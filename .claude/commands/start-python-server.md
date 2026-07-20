---
description: Start the dining Django dev server (Docker + MariaDB + venv prerequisites)
argument-hint: (no arguments)
---

1. **Switch to worktree.** All work runs in the worktree at `D:\GitHub\one-system-project\.claude\worktrees\category-serializer-refactor` on branch `feature/category-serializer-refactor`. `cd` there before doing anything else — this skill assumes that CWD, regardless of where it was invoked from. Do not check the current branch; just `cd`.

2. **Prereq 1 — Docker daemon alive.** Run `docker info`. If exit code is non-zero, hard-stop with: "Docker Desktop daemon is not running. Launch Docker Desktop from the Start menu, wait for the whale icon to settle, then re-run /start-python-server."

3. **Prereq 2 — MariaDB container healthy.** Run `docker ps --filter "name=dining-mariadb-1" --format "{{.Status}}"`. If empty, run `docker start dining-mariadb-1`. Re-run the filter. If still empty or status is not `Up` / `healthy`, hard-stop with the last `docker start` output appended.

4. **Prereq 3 — host port 3311 reachable.** Run `netstat -ano | grep ":3311 "`. If the output contains no `LISTENING` line, hard-stop with: "Port 3311 is not listening on the host. Check the dining-mariadb-1 container's port mapping."

5. **Start runserver (background).** Already in the worktree root (cwd-dependent for `manage.py` resolution). Invoke via the Bash tool with `run_in_background: true`:

   "C:\Users\Johnrey Layaque\Envs\one_system_project_py3_10_dj4_1_2\Scripts\python.exe" manage.py runserver 192.168.14.26:5050

   Note: keep the Windows path quoted as shown — Git Bash's MSYS2 layer preserves backslashes inside double quotes.

6. **Verify boot.** Poll the background task's output with `BashOutput`, `sleep 1` between checks, up to 10 iterations (~10s total), looking for `Starting development server at http://192.168.14.26:5050/`. Success: print the URL and the background task id. Failure: print the captured traceback verbatim and tell the user to re-check the prerequisite steps.