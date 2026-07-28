#!/bin/bash

# Usage: ./docs/fix/add-error.sh
# Prompts for error details and appends to docs/fix/errors.md

ERROR_FILE="docs/fix/errors.md"

echo "=== Document Error ==="
echo ""
read -p "Error type: " error_type
read -p "Error message: " error_msg
read -p "Root cause: " root_cause
read -p "Fix applied: " fix
read -p "File affected: " file

# Escape for markdown
error_msg_esc="${error_msg//\"/\\\"}"
fix_esc="${fix//\"/\\\"}"

ENTRY="- **$error_type**: $error_msg_esc
  - Root cause: $root_cause
  - Fix: $fix_esc
  - File: \`$file\`
  - Commit: \`$(git rev-parse --short HEAD 2>/dev/null || echo 'uncommitted')\`
"

if [ -f "$ERROR_FILE" ]; then
  # Check if entry already exists
  if grep -q "$error_msg_esc" "$ERROR_FILE"; then
    echo "Error already documented."
  else
    echo "" >> "$ERROR_FILE"
    echo "$ENTRY" >> "$ERROR_FILE"
    echo "Appended to $ERROR_FILE"
  fi
else
  # Create new file
  echo "# Errors & Fixes Log" > "$ERROR_FILE"
  echo "" >> "$ERROR_FILE"
  echo "## $(date '+%Y-%m-%d')" >> "$ERROR_FILE"
  echo "" >> "$ERROR_FILE"
  echo "$ENTRY" >> "$ERROR_FILE"
  echo "Created $ERROR_FILE"
fi
