#!/bin/zsh
set -eu

task_repo_dir="${0:A:h}"
cd -- "$task_repo_dir"
task_launch_file="../private/world-travels/admin-session.url"

if /usr/bin/curl --silent --fail --max-time 2 http://127.0.0.1:3140/ >/dev/null && [[ -r "$task_launch_file" ]]; then
  task_launch_url=""
  IFS= read -r task_launch_url < "$task_launch_file" || true
  if [[ "$task_launch_url" == http://127.0.0.1:3140/\#* ]]; then
    /usr/bin/open "$task_launch_url"
    exit 0
  fi
fi

exec npm run admin
