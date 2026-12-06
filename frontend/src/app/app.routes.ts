import { Routes } from '@angular/router';
import { requiereAcceso, requiereRol, requiereSesion, soloSinSesion } from './core/auth/auth.guard';

const administraUsuarios = requiereRol('Administrador', 'Jefe de unidad');
const verHojas = requiereRol('Despacho', 'Administrador');
const trabajaConHojas = requiereRol('Despacho', 'Jefe de unidad', 'Tecnico');
const formularioUsuario = () =>
  import('./features/usuarios/formulario/formulario-usuario').then((m) => m.FormularioUsuario);

export const routes: Routes = [
  {
    path: 'login',
    title: 'Iniciar sesión · SADM-6',
    canActivate: [soloSinSesion],
    loadComponent: () => import('./features/auth/login/login').then((m) => m.Login),
  },
  {
    path: 'cambiar-contrasena',
    title: 'Cambiar contraseña · SADM-6',
    canActivate: [requiereSesion],
    loadComponent: () =>
      import('./features/auth/cambiar-contrasena/cambiar-contrasena').then(
        (m) => m.CambiarContrasena,
      ),
  },
  {
    path: '',
    canActivate: [requiereAcceso],
    loadComponent: () => import('./features/layout/layout').then((m) => m.Layout),
    children: [
      {
        path: '',
        title: 'Inicio · SADM-6',
        loadComponent: () => import('./features/inicio/inicio').then((m) => m.Inicio),
      },
      {
        path: 'hojas',
        title: 'Hojas de ruta · SADM-6',
        canActivate: [verHojas],
        loadComponent: () => import('./features/hojas/lista/lista-hojas').then((m) => m.ListaHojas),
      },
      {
        path: 'hojas/nueva',
        title: 'Crear hoja de ruta · SADM-6',
        canActivate: [requiereRol('Despacho')],
        loadComponent: () => import('./features/hojas/nueva/nueva-hoja').then((m) => m.NuevaHoja),
      },
      {
        path: 'hojas/:id',
        title: 'Hoja de ruta · SADM-6',
        loadComponent: () =>
          import('./features/hojas/detalle/detalle-hoja').then((m) => m.DetalleHojaPagina),
      },
      {
        path: 'bandeja',
        title: 'Bandeja · SADM-6',
        canActivate: [trabajaConHojas],
        loadComponent: () => import('./features/bandeja/lista/bandeja').then((m) => m.Bandeja),
      },
      {
        path: 'derivar/:idHoja',
        title: 'Derivar · SADM-6',
        canActivate: [trabajaConHojas],
        loadComponent: () => import('./features/bandeja/derivar/derivar').then((m) => m.Derivar),
      },
      {
        path: 'conclusiones',
        title: 'Concluidos · SADM-6',
        canActivate: [requiereRol('Jefe de unidad', 'Tecnico')],
        loadComponent: () =>
          import('./features/conclusiones/lista/conclusiones').then((m) => m.Conclusiones),
      },
      {
        path: 'desconcluir/:idHoja',
        title: 'Desconcluir · SADM-6',
        canActivate: [requiereRol('Tecnico')],
        data: { modo: 'desconcluir' },
        loadComponent: () => import('./features/bandeja/derivar/derivar').then((m) => m.Derivar),
      },
      {
        path: 'alertas',
        title: 'Alertas · SADM-6',
        loadComponent: () => import('./features/alertas/alertas').then((m) => m.AlertasPagina),
      },
      {
        path: 'reportes',
        title: 'Reportes · SADM-6',
        canActivate: [requiereRol('Administrador', 'Despacho', 'Jefe de unidad')],
        loadComponent: () => import('./features/reportes/reportes').then((m) => m.Reportes),
      },
      {
        path: 'buscar',
        title: 'Buscar · SADM-6',
        loadComponent: () => import('./features/busqueda/buscar/buscar').then((m) => m.Buscar),
      },
      {
        path: 'usuarios',
        title: 'Usuarios · SADM-6',
        canActivate: [administraUsuarios],
        loadComponent: () =>
          import('./features/usuarios/lista/lista-usuarios').then((m) => m.ListaUsuarios),
      },
      {
        path: 'usuarios/nuevo',
        title: 'Registrar usuario · SADM-6',
        canActivate: [administraUsuarios],
        loadComponent: formularioUsuario,
      },
      {
        path: 'usuarios/:id',
        title: 'Modificar usuario · SADM-6',
        canActivate: [administraUsuarios],
        loadComponent: formularioUsuario,
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
