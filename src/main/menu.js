// The menu bar of macOS. Electron names its items in English only, so Spanish brings its own names.
const ES = {
  appMenu: 'CekSize+',
  about: 'Acerca de CekSize+', services: 'Servicios', hide: 'Ocultar CekSize+', hideOthers: 'Ocultar otros', unhide: 'Mostrar todo', quit: 'Salir de CekSize+',
  fileMenu: 'Archivo', close: 'Cerrar ventana',
  editMenu: 'Edición', undo: 'Deshacer', redo: 'Rehacer', cut: 'Cortar', copy: 'Copiar', paste: 'Pegar', pasteAndMatchStyle: 'Pegar con el mismo estilo', delete: 'Eliminar', selectAll: 'Seleccionar todo',
  windowMenu: 'Ventana', togglefullscreen: 'Pantalla completa', minimize: 'Minimizar', zoom: 'Zoom', front: 'Traer todo al frente',
};
const MENUS = {
  appMenu: ['about', null, 'services', null, 'hide', 'hideOthers', 'unhide', null, 'quit'],
  fileMenu: ['close'],
  editMenu: ['undo', 'redo', null, 'cut', 'copy', 'paste', 'pasteAndMatchStyle', 'delete', 'selectAll'],
  windowMenu: ['minimize', 'zoom', 'togglefullscreen', null, 'front'],
};
export function macMenu(lang) {
  const item = (role) => (role ? { role, ...(lang === 'es' && ES[role] && { label: ES[role] }) } : { type: 'separator' });
  return Object.entries(MENUS).map(([role, items]) => ({ ...item(role), submenu: items.map(item) }));
}
