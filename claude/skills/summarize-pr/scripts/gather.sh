#!/usr/bin/env bash
# Reads one PR from GitHub into a folder. It only reads: nothing is written to GitHub.
# Usage: gather.sh <out-dir> [<PR number, URL or branch>]
# Without a PR argument, it uses the PR of the current branch.
set -euo pipefail

out=${1:?Usage: gather.sh <out-dir> [<PR number, URL or branch>]}
pr=${2:-}
mkdir -p "$out"

gh pr view ${pr:+"$pr"} \
	--json number,title,body,url,state,author,baseRefName,headRefName,headRefOid,additions,deletions,changedFiles \
	> "$out/pr.json"

number=$(jq -r .number "$out/pr.json")
url=$(jq -r .url "$out/pr.json")
repo_path=${url#https://github.com/}
owner=${repo_path%%/*}
name_and_rest=${repo_path#*/}
name=${name_and_rest%%/*}

jq -r .body "$out/pr.json" > "$out/description.md"
gh pr diff "$number" -R "$owner/$name" > "$out/full.diff"
gh pr view "$number" -R "$owner/$name" --json files \
	--jq '.files[] | "\(.additions)\t\(.deletions)\t\(.path)"' > "$out/files.tsv"

# Open threads on the current diff that a person started. GitHub Apps (AI reviewers) are "Bot" authors.
gh api graphql -F owner="$owner" -F name="$name" -F number="$number" -f query='
query($owner: String!, $name: String!, $number: Int!) {
	repository(owner: $owner, name: $name) {
		pullRequest(number: $number) {
			reviewThreads(first: 100) {
				nodes {
					path line diffSide isResolved isOutdated
					comments(first: 50) { nodes { author { __typename login } body url } }
				}
			}
		}
	}
}' --jq '[.data.repository.pullRequest.reviewThreads.nodes[]
	| select((.isResolved | not) and (.isOutdated | not) and .comments.nodes[0].author.__typename != "Bot")
	| {
		path, line,
		side: (if .diffSide == "LEFT" then "old" else "new" end),
		comments: [.comments.nodes[] | {author: (.author.login // "ghost"), body, url}]
	}]' > "$out/threads.json"

jq -r '"PR #\(.number): \(.title)\n\(.url)\n\(.headRefName) → \(.baseRefName), head \(.headRefOid)\n+\(.additions) −\(.deletions), author \(.author.login), \(.state)"' "$out/pr.json"
echo "Repo: https://github.com/$owner/$name"
echo "Open review threads started by people: $(jq length "$out/threads.json")"

head_sha=$(jq -r .headRefOid "$out/pr.json")
if [ "$(git rev-parse HEAD 2>/dev/null || true)" != "$head_sha" ]; then
	echo "Local HEAD is not the PR head. Read code with: git show $head_sha:<path>"
	echo "If that commit is missing: git fetch origin $(jq -r .headRefName "$out/pr.json")"
fi
