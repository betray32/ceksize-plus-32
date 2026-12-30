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

// The same for Dolphin, the file manager of KDE: a service menu, which it shows for folders only. The path is
// quoted twice, as the desktop entry format asks: once for the argument, once for the value of the key.
const argument = (s) => `"${s.replace(/["`$\\]/g, '\\$&').replaceAll('%', '%%')}"`;
export const serviceMenu = (command, label, icon) => `[Desktop Entry]
Type=Service
MimeType=inode/directory;
Actions=ceksizeScan;
X-KDE-ServiceTypes=KonqPopupMenu/Plugin
X-KDE-Priority=TopLevel

[Desktop Action ceksizeScan]
Name=${label}
Icon=${icon}
Exec=${command.map(argument).join(' ').replaceAll('\\', '\\\\')} %f
`;
export const isKde = (desktop = process.env.XDG_CURRENT_DESKTOP) => /(^|:)KDE(:|$)/i.test(desktop ?? '');
