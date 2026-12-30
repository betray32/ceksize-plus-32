// The script that Files (Nautilus) shows under right-click > Scripts. Files starts it in the folder being
// looked at and passes the names of what is selected, if anything.
const quote = (s) => `'${s.replaceAll("'", "'\\''")}'`;
export const filesScript = (command) => `#!/bin/sh
# Added by CekSize+. Turn it off in the app's settings.
folder="$PWD"
if [ -n "$1" ]; then
  case "$1" in /*) folder="$1" ;; *) folder="$PWD/$1" ;; esac
  [ -d "$folder" ] || folder="$PWD"
fi
exec ${command.map(quote).join(' ')} "$folder"
`;
