const T = {
  en: {
    startTitle: 'What is filling your disk?', startText: 'Choose a disk or a folder. You can also drop one here.', pick: 'Choose a folder', recent: 'Recent', free: '{0} free of {1}', drop: 'Drop to scan this folder',
    scanning: 'Scanning', stop: 'Stop', rescan: 'Scan again', up: 'Up one folder', home: 'Disks', search: 'Search, *.mp4, >500mb', settings: 'Settings', more: 'More',
    folders: 'Folders', largest: 'Largest', kinds: 'Types', ages: 'Age', dupes: 'Duplicates', empties: 'Empty', results: 'Results',
    name: 'Name', size: 'Size', alloc: 'On disk', share: 'Share', files: 'Files', modified: 'Modified', count: 'File count',
    tree: 'Tree', treemap: 'Map', sunburst: 'Rings', bubbles: 'Bubbles', layers: 'Layers', viewsLabel: 'Diagram',
    byKind: 'Colour by type', byAge: 'Colour by age', measure: 'Measure',
    images: 'Images', video: 'Video', documents: 'Documents', archives: 'Archives', audio: 'Audio', code: 'Code', apps: 'Apps and system', other: 'Other',
    age0: 'Under a month', age1: '1 to 6 months', age2: '6 to 12 months', age3: '1 to 2 years', age4: '2 to 5 years', age5: 'Over 5 years', oldFiles: 'Heaviest files untouched for over a year', noExt: 'No extension',
    open: 'Open', reveal: 'Show in folder', focus: 'Go into this folder', preview: 'Preview', copyPath: 'Copy path', trash: 'Move to trash', erase: 'Delete permanently',
    trashQ: 'Move {0} to the trash?', eraseQ: 'Permanently delete {0}?', trashText: 'This takes {1} on disk. You can restore it from the trash.', eraseText: 'This takes {1} on disk. It cannot be undone.', items: '{0} items', cancel: 'Cancel', dontAsk: 'Do not ask again when moving to the trash',
    trashed: 'Moved to the trash: {0}', erased: 'Deleted: {0}', failed: '{0} could not be deleted. They may be in use or need administrator rights.', failed_1: '{0} could not be deleted. It may be in use or need administrator rights.', oddName: 'Windows cannot handle the name "{0}" because it ends in a dot or a space. You can still delete it permanently.', deleteFirst: 'Wait for the deletion to finish.', notFolder: 'it is not a folder', protected: '{0} is protected: the system needs it, so CekSize+ will not delete it.', deleting: 'Deleting {0} of {1}',
    filesN: '{0} files', filesN_1: '{0} file', foldersN: '{0} folders', foldersN_1: '{0} folder', doneIn: 'Scanned in {0} s', stopped: 'Scan stopped. These totals are partial.', denied: '{0} folders could not be read', denied_1: '{0} folder could not be read', elevate: 'Restart as administrator', macDenied: 'Give CekSize+ Full Disk Access in System Settings to read them.', small: '{0} smaller items', small_1: '{0} smaller item', selected: '{0} selected, {1}',
    findDupes: 'Find duplicates', dupesText: 'Compares the content of files of {0} or more inside {1}.', dupes1: 'Comparing file beginnings', dupes2: 'Comparing full contents', noDupes: 'No duplicate files here.', copies: '{0} copies, {1} each', selectCopies: 'Select all but the oldest', wasted: '{0} could be freed',
    noEmpties: 'No empty folders here.', nothing: 'Nothing matches.', emptyHere: 'This folder is empty.', truncated: '{0} more not listed', found: '{0} found',
    exportCsv: 'Export folders to CSV', exportAll: 'Export folders and files to CSV', exportPng: 'Save diagram as image', newWindow: 'New window', exported: 'Exported {0} rows', exported_1: 'Exported {0} row', saved: 'Image saved',
    language: 'Language', auto: 'Same as system', theme: 'Theme', dark: 'Dark', light: 'Light', units: 'Units', binary: '1 KB = 1024 bytes', decimal: '1 KB = 1000 bytes', threads: 'Scanning threads', automatic: 'Automatic', exclude: 'Skip names', excludeHelp: 'Files or folders to leave out, separated by commas. Applies on the next scan.', dupMin: 'Compare duplicates from (MB)', confirmTrash: 'Ask before moving to the trash', splash: 'Show the opening animation', integration: 'Add "Scan with CekSize+" to the right-click menu', integrationFail: 'The menu could not be changed.', close: 'Close', scanError: 'That folder could not be scanned: {0}', engineGone: 'The scan ended unexpectedly. Scan again to continue.', noPreview: 'No preview for this type of file.', loading: 'Calculating', live: 'so far', hiddenKids: '+{0} more',
  },
  es: {
    startTitle: '¿Qué está llenando tu disco?', startText: 'Elige un disco o una carpeta. También puedes arrastrar una hasta aquí.', pick: 'Elegir carpeta', recent: 'Recientes', free: '{0} libres de {1}', drop: 'Suelta para analizar esta carpeta',
    scanning: 'Analizando', stop: 'Detener', rescan: 'Analizar de nuevo', up: 'Subir una carpeta', home: 'Discos', search: 'Buscar, *.mp4, >500mb', settings: 'Opciones', more: 'Más',
    folders: 'Carpetas', largest: 'Pesados', kinds: 'Tipos', ages: 'Edad', dupes: 'Duplicados', empties: 'Vacías', results: 'Resultados',
    name: 'Nombre', size: 'Tamaño', alloc: 'En disco', share: 'Parte', files: 'Archivos', modified: 'Modificado', count: 'Cantidad de archivos',
    tree: 'Árbol', treemap: 'Mapa', sunburst: 'Anillos', bubbles: 'Burbujas', layers: 'Capas', viewsLabel: 'Diagrama',
    byKind: 'Color por tipo', byAge: 'Color por antigüedad', measure: 'Medida',
    images: 'Imágenes', video: 'Video', documents: 'Documentos', archives: 'Comprimidos', audio: 'Audio', code: 'Código', apps: 'Apps y sistema', other: 'Otros',
    age0: 'Menos de un mes', age1: '1 a 6 meses', age2: '6 a 12 meses', age3: '1 a 2 años', age4: '2 a 5 años', age5: 'Más de 5 años', oldFiles: 'Los más pesados sin cambios hace más de un año', noExt: 'Sin extensión',
    open: 'Abrir', reveal: 'Mostrar en su carpeta', focus: 'Entrar a esta carpeta', preview: 'Vista previa', copyPath: 'Copiar ruta', trash: 'Mover a la papelera', erase: 'Eliminar para siempre',
    trashQ: '¿Mover {0} a la papelera?', eraseQ: '¿Eliminar {0} para siempre?', trashText: 'Ocupa {1} en disco. Puedes restaurarlo desde la papelera.', eraseText: 'Ocupa {1} en disco. Esto no se puede deshacer.', items: '{0} elementos', cancel: 'Cancelar', dontAsk: 'No volver a preguntar al mover a la papelera',
    trashed: 'En la papelera: {0}', erased: 'Eliminado: {0}', failed: 'No se pudieron eliminar {0}. Puede que estén en uso o necesiten permisos de administrador.', failed_1: 'No se pudo eliminar {0}. Puede que esté en uso o necesite permisos de administrador.', oddName: 'Windows no puede manejar el nombre "{0}" porque termina en punto o espacio. Aún puedes eliminarlo para siempre.', deleteFirst: 'Espera a que termine la eliminación.', notFolder: 'no es una carpeta', protected: '{0} está protegido: el sistema lo necesita, así que CekSize+ no lo elimina.', deleting: 'Eliminando {0} de {1}',
    filesN: '{0} archivos', filesN_1: '{0} archivo', foldersN: '{0} carpetas', foldersN_1: '{0} carpeta', doneIn: 'Analizado en {0} s', stopped: 'Análisis detenido. Estos totales son parciales.', denied: 'No se pudieron leer {0} carpetas', denied_1: 'No se pudo leer {0} carpeta', elevate: 'Reiniciar como administrador', macDenied: 'Para leerlas, dale a CekSize+ acceso total al disco en Ajustes del Sistema.', small: '{0} elementos más pequeños', small_1: '{0} elemento más pequeño', selected: '{0} seleccionados, {1}',
    findDupes: 'Buscar duplicados', dupesText: 'Compara el contenido de los archivos de {0} o más dentro de {1}.', dupes1: 'Comparando el inicio de los archivos', dupes2: 'Comparando el contenido completo', noDupes: 'No hay archivos duplicados aquí.', copies: '{0} copias de {1} cada una', selectCopies: 'Seleccionar todas menos la más antigua', wasted: 'Podrías liberar {0}',
    noEmpties: 'No hay carpetas vacías aquí.', nothing: 'Nada coincide.', emptyHere: 'Esta carpeta está vacía.', truncated: '{0} más sin mostrar', found: '{0} encontrados',
    exportCsv: 'Exportar carpetas a CSV', exportAll: 'Exportar carpetas y archivos a CSV', exportPng: 'Guardar diagrama como imagen', newWindow: 'Ventana nueva', exported: '{0} filas exportadas', exported_1: '{0} fila exportada', saved: 'Imagen guardada',
    language: 'Idioma', auto: 'Igual que el sistema', theme: 'Tema', dark: 'Oscuro', light: 'Claro', units: 'Unidades', binary: '1 KB = 1024 bytes', decimal: '1 KB = 1000 bytes', threads: 'Hilos de análisis', automatic: 'Automático', exclude: 'Omitir nombres', excludeHelp: 'Archivos o carpetas que no se cuentan, separados por comas. Se aplica en el próximo análisis.', dupMin: 'Comparar duplicados desde (MB)', confirmTrash: 'Preguntar antes de mover a la papelera', splash: 'Mostrar la animación de inicio', integration: 'Agregar "Analizar con CekSize+" al menú del clic derecho', integrationFail: 'No se pudo cambiar el menú.', close: 'Cerrar', scanError: 'No se pudo analizar esa carpeta: {0}', engineGone: 'El análisis terminó de forma inesperada. Analiza de nuevo para continuar.', noPreview: 'No hay vista previa para este tipo de archivo.', loading: 'Calculando', live: 'hasta ahora', hiddenKids: '+{0} más',
  },
};
let lang = 'en', step = 1024;
export function setup(settings, locale) {
  lang = settings.lang !== 'auto' ? settings.lang : locale.startsWith('es') ? 'es' : 'en';
  step = settings.units === 'decimal' ? 1000 : 1024;
  document.documentElement.lang = lang;
}
const form = (key, n) => (n === '1' && T.en[key + '_1'] ? key + '_1' : key);
export const t = (name, ...a) => { const key = form(name, a[0]); return (T[lang][key] ?? T.en[key] ?? key).replace(/\{(\d)\}/g, (_, i) => a[i] ?? ''); };
export const num = (n) => Math.round(n).toLocaleString(lang);
export function bytes(n) {
  let u = 0;
  while (Math.abs(n) >= step && u < 5) { n /= step; u++; }
  if (Math.round(n) >= step && u < 5) { n /= step; u++; }
  const digits = u === 0 || n >= 100 ? 0 : n >= 10 ? 1 : 2;
  return n.toLocaleString(lang, { minimumFractionDigits: digits, maximumFractionDigits: digits }) + ' ' + ['B', 'KB', 'MB', 'GB', 'TB', 'PB'][u];
}
export const percent = (x) => (x > 0 && x < 0.001 ? '<0' + (lang === 'es' ? ',' : '.') + '1' : (x * 100).toLocaleString(lang, { minimumFractionDigits: x > 0 && x < 0.9995 ? 1 : 0, maximumFractionDigits: 1 })) + '%';
export const date = (s) => (s ? new Date(s * 1000).toLocaleDateString(lang, { year: 'numeric', month: 'short', day: 'numeric' }) : '');
export const keys = Object.keys(T.en), dictionaries = T;
