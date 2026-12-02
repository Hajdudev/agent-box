#!/usr/bin/env node
// Cuts the branch's change into hunk units, builds the review stack from plan.json, and cleans it up.
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const STACK_REF = 'refs/split-review/stack';
const DOORS = ['one-way', 'two-way'];

const [command, baseArg] = process.argv.slice(2);
const commands = { prepare, build, clean };

if (!commands[command]) {
  console.error('Usage: stack.mjs prepare [<base>] | build | clean');
  process.exit(2);
}
try {
  commands[command](baseArg);
} catch (error) {
  console.error(error.message);
  process.exit(1);
}

function prepare(baseRef) {
  const workDir = resetWorkDir();
  const base = git(['merge-base', baseRef ?? defaultBaseRef(), 'HEAD']);
  const topTree = snapshotWorkingTree();
  const diff = gitRaw(['diff', '--binary', '--no-renames', '--no-color', '--no-ext-diff', base, topTree]);
  if (diff === '') throw new Error(`Nothing to split: the working tree matches ${base}.`);

  const units = splitIntoUnits(diff);
  writeFileSync(join(workDir, 'full.diff'), diff);
  writeUnits(workDir, units);
  writeJson(workDir, 'state.json', { base, topTree });

  const files = new Set(units.map(({ path }) => path)).size;
  const { adds, dels } = sumChanges(units);
  console.log(`Base ${base.slice(0, 9)}: ${files} files, +${adds} -${dels}, ${units.length} units.`);
  console.log(`Read ${join(workDir, 'units.tsv')} and ${join(workDir, 'full.diff')}.`);
}

function build() {
  const workDir = workDirPath();
  const { base, topTree } = readJson(workDir, 'state.json');
  const units = readJson(workDir, 'units.json');
  const slices = readPlan(workDir, units);

  const stack = commitSlices({ base, slices, units, workDir });
  git(['update-ref', STACK_REF, stack.at(-1).sha]);
  writeJson(workDir, 'stack.json', stack);

  const stackTree = git(['rev-parse', `${STACK_REF}^{tree}`]);
  if (stackTree !== topTree) {
    throw new Error(`The top of the stack differs from the working tree:\n${git(['diff', '--stat', stackTree, topTree])}`);
  }
  console.log(`${STACK_REF}: ${stack.length} slices, the top matches the working tree.`);
  stack.forEach(({ number, door, adds, dels, sha, title }) =>
    console.log(`${number}/${stack.length}  ${door}  +${adds} -${dels}  ${sha.slice(0, 9)}  ${title}`),
  );
}

function clean() {
  if (git(['show-ref', STACK_REF], { allowFailure: true }) !== '') git(['update-ref', '-d', STACK_REF]);
  rmSync(workDirPath(), { recursive: true, force: true });
  console.log(`Deleted ${STACK_REF} and ${workDirPath()}.`);
}

function snapshotWorkingTree() {
  return withTempIndex((index) => {
    copyFileSync(git(['rev-parse', '--path-format=absolute', '--git-path', 'index']), index);
    git(['add', '-A'], { index });
    return git(['write-tree'], { index });
  });
}

function splitIntoUnits(diff) {
  return splitIntoFileSections(diff)
    .flatMap(toUnits)
    .map((unit, position) => ({ id: String(position + 1).padStart(3, '0'), ...unit }));
}

function splitIntoFileSections(diff) {
  const lines = diff.slice(0, -1).split('\n');
  return lines.reduce((sections, line) => {
    if (line.startsWith('diff --git ')) return [...sections, [line]];
    sections.at(-1).push(line);
    return sections;
  }, []);
}

function toUnits(section) {
  const firstHunk = section.findIndex((line) => line.startsWith('@@ '));
  const header = firstHunk === -1 ? section : section.slice(0, firstHunk);
  const file = { path: pathOf(section[0]), status: statusOf(header) };
  if (firstHunk === -1) return [{ ...file, adds: 0, dels: 0, context: '', patch: section }];

  return splitIntoHunks(section.slice(firstHunk)).map((hunk, position) => ({
    ...file,
    ...countChanges(hunk),
    context: hunk[0].slice(hunk[0].indexOf('@@', 2) + 2).trim(),
    patch: [...(position === 0 ? header : withoutModeChange(header)), ...hunk],
  }));
}

function splitIntoHunks(lines) {
  return lines.reduce((hunks, line) => {
    if (line.startsWith('@@ ')) return [...hunks, [line]];
    hunks.at(-1).push(line);
    return hunks;
  }, []);
}

// "diff --git a/<path> b/<path>": both paths are equal because renames are off.
function pathOf(diffLine) {
  const paths = diffLine.slice('diff --git '.length);
  return paths.slice('a/'.length, (paths.length - 1) / 2);
}

function statusOf(header) {
  if (header.includes('GIT binary patch')) return 'binary';
  if (header.some((line) => line.startsWith('new file mode'))) return 'new';
  if (header.some((line) => line.startsWith('deleted file mode'))) return 'deleted';
  return 'modified';
}

// A mode change travels with the file's first hunk only, so later hunks still apply.
function withoutModeChange(header) {
  return header.filter((line) => !line.startsWith('old mode ') && !line.startsWith('new mode '));
}

function countChanges([, ...body]) {
  return {
    adds: body.filter((line) => line.startsWith('+')).length,
    dels: body.filter((line) => line.startsWith('-')).length,
  };
}

function sumChanges(units) {
  return units.reduce(({ adds, dels }, unit) => ({ adds: adds + unit.adds, dels: dels + unit.dels }), {
    adds: 0,
    dels: 0,
  });
}

function writeUnits(workDir, units) {
  mkdirSync(join(workDir, 'units'));
  units.forEach(({ id, patch }) => writeFileSync(unitPath(workDir, id), `${patch.join('\n')}\n`));

  const summaries = units.map(({ patch, ...summary }) => summary);
  writeJson(workDir, 'units.json', summaries);
  const rows = summaries.map(({ id, path, status, adds, dels, context }) =>
    [id, path, status, `+${adds}`, `-${dels}`, context].join('\t'),
  );
  writeFileSync(join(workDir, 'units.tsv'), `${['id\tpath\tstatus\tadds\tdels\tcontext', ...rows].join('\n')}\n`);
}

function readPlan(workDir, units) {
  const { slices = [] } = readJson(workDir, 'plan.json');
  const unitIds = units.map(({ id }) => id);
  const plannedIds = slices.flatMap(({ units: ids = [] }) => ids);

  const errors = [
    ...slices.flatMap(({ title, door, units: ids = [] }, position) => [
      ...(title ? [] : [`slice ${position + 1} has no title`]),
      ...(DOORS.includes(door) ? [] : [`slice ${position + 1} door must be ${DOORS.join(' or ')}`]),
      ...(ids.length > 0 ? [] : [`slice ${position + 1} has no units`]),
    ]),
    ...plannedIds.filter((id) => !unitIds.includes(id)).map((id) => `unknown unit ${id}`),
    ...plannedIds.filter((id, position) => plannedIds.indexOf(id) !== position).map((id) => `unit ${id} is in two slices`),
    ...unitIds.filter((id) => !plannedIds.includes(id)).map((id) => `unit ${id} is in no slice`),
  ];
  if (errors.length > 0) throw new Error(`plan.json is not valid:\n${errors.join('\n')}`);
  return slices;
}

function commitSlices({ base, slices, units, workDir }) {
  return withTempIndex((index) => {
    git(['read-tree', base], { index });
    return slices.reduce((stack, slice, position) => {
      const parent = stack.at(-1)?.sha ?? base;
      return [...stack, commitSlice({ slice, number: position + 1, total: slices.length, parent, units, index, workDir })];
    }, []);
  });
}

function commitSlice({ slice: { title, door, units: ids }, number, total, parent, units, index, workDir }) {
  const sortedIds = [...ids].sort();
  sortedIds.forEach((id) => applyUnit({ id, index, workDir }));

  const tree = git(['write-tree'], { index });
  const sha = git(['commit-tree', tree, '-p', parent, '-m', `[${number}/${total} ${door}] ${title}`]);
  const sliceUnits = units.filter(({ id }) => sortedIds.includes(id));
  const files = [...new Set(sliceUnits.map(({ path }) => path))];
  return { number, title, door, sha, files, ...sumChanges(sliceUnits) };
}

function applyUnit({ id, index, workDir }) {
  try {
    git(['apply', '--cached', '--whitespace=nowarn', unitPath(workDir, id)], { index });
  } catch (error) {
    throw new Error(`Unit ${id} does not apply after the slices before it. Put it in the slice of the unit it builds on.\n${error.message}`);
  }
}

function withTempIndex(run) {
  const dir = mkdtempSync(join(tmpdir(), 'split-review-'));
  try {
    return run(join(dir, 'index'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function defaultBaseRef() {
  return git(['symbolic-ref', '-q', '--short', 'refs/remotes/origin/HEAD'], { allowFailure: true }) || 'origin/development';
}

function resetWorkDir() {
  const workDir = workDirPath();
  rmSync(workDir, { recursive: true, force: true });
  mkdirSync(workDir, { recursive: true });
  return workDir;
}

function workDirPath() {
  return join(git(['rev-parse', '--absolute-git-dir']), 'split-review');
}

function unitPath(workDir, id) {
  return join(workDir, 'units', `${id}.patch`);
}

function readJson(workDir, name) {
  return JSON.parse(readFileSync(join(workDir, name), 'utf8'));
}

function writeJson(workDir, name, value) {
  writeFileSync(join(workDir, name), `${JSON.stringify(value, null, 2)}\n`);
}

function git(args, options = {}) {
  return gitRaw(args, options).trim();
}

function gitRaw(args, { index, allowFailure = false } = {}) {
  try {
    return execFileSync('git', args, {
      encoding: 'utf8',
      maxBuffer: 1024 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: index ? { ...process.env, GIT_INDEX_FILE: index } : process.env,
    });
  } catch (error) {
    if (allowFailure) return '';
    throw new Error(`git ${args.join(' ')} failed: ${error.stderr || error.message}`);
  }
}
