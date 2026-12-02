#!/usr/bin/env bash
# Saves the working tree, untracked files included, as a branch; the working tree, index and HEAD stay as they are.
set -euo pipefail

cd "$(git rev-parse --show-toplevel)"
branch=$(git rev-parse --abbrev-ref HEAD)
reference="${1:-$branch-reference}"

if git show-ref --verify --quiet "refs/heads/$reference"; then
  echo "Branch $reference already exists. Pass another name: save-reference.sh <name>" >&2
  exit 1
fi

index=$(mktemp)
trap 'rm -f "$index"' EXIT
cp "$(git rev-parse --git-path index)" "$index"
GIT_INDEX_FILE="$index" git add -A
tree=$(GIT_INDEX_FILE="$index" git write-tree)
commit=$(git commit-tree "$tree" -p HEAD -m "Reference version of $branch before shrink")
git branch "$reference" "$commit"

echo "Saved the working tree as $reference ($commit)"
