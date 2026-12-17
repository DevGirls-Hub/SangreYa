import { Routes } from '@angular/router';
import { PublicLayout } from './layouts/public-layout/public-layout';
import { AdminLayout } from './layouts/admin-layout/admin-layout';
import { Landing } from './pages/public/home/landing';
import { QuienesSomos } from './pages/public/quienes-somos/quienes-somos';
import { Login } from './pages/public/login/login';
import { Campanias } from './pages/public/campanias/campanias';
import { CampaniaDetalle } from './pages/public/campania-detalle/campania-detalle';
import { Registro } from './pages/public/registro/registro';
import { Informate } from './pages/public/informate/informate';
import { RecuperarPassword } from './pages/public/recuperar-password/recuperar-password';
import { Contactanos } from './pages/public/contactanos/contactanos';
import { MisInscripciones } from './pages/public/mis-inscripciones/mis-inscripciones';
import { Mensajeria } from './pages/public/mensajeria/mensajeria';
import { DetalleConversacion } from './pages/public/mensajeria/detalle-conversacion/detalle-conversacion';
import { AdminDashboard } from './pages/admin/dashboard/dashboard';
import { AdminCampanias } from './pages/admin/campanias/campanias';
import { AdminInscripciones } from './pages/admin/inscripciones/inscripciones';
import { Usuarios } from './pages/admin/usuarios/usuarios';
import { CampaniaForm } from './pages/admin/campanias/campania-form/campania-form';
import { ContactosAdmin } from './pages/admin/contactos/contactos';
import { MensajeriaAdmin } from './pages/admin/mensajeria-admin/mensajeria-admin';
import { DetalleConversacionAdmin } from './pages/admin/mensajeria-admin/detalle-conversacion/detalle-conversacion';
import { authGuard, usuarioGuard } from './guards/auth-guard';

export const routes: Routes = [

    {
        path: '',
        component: PublicLayout,
        children: [
            { path: '', component: Landing },
            { path: 'quienes-somos', component: QuienesSomos },
            { path: 'login', component: Login },
            { path: 'recuperar-password', component: RecuperarPassword },
            { path: 'campanias', component: Campanias },
            { path: 'campanias/:id', component: CampaniaDetalle },
            { path: 'registro', component: Registro },
            { path: 'informate', component: Informate },
            { path: 'contactanos', component: Contactanos },
            { path: 'mis-inscripciones', component: MisInscripciones },

            { path: 'mensajeria', component: Mensajeria, canActivate: [usuarioGuard] },
            { path: 'mensajeria/:id', component: DetalleConversacion, canActivate: [usuarioGuard] },
        ]
    },

    {
        path: 'admin',
        component: AdminLayout,
        canActivate: [authGuard],
        children: [
            { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
            { path: 'dashboard', component: AdminDashboard },
            { path: 'campanias', component: AdminCampanias },
            { path: 'inscripciones', component: AdminInscripciones },
            { path: 'usuarios', component: Usuarios },
            { path: 'campanias/nueva', component: CampaniaForm },
            { path: 'campanias/editar/:id', component: CampaniaForm },
            { path: 'contactos', component: ContactosAdmin },
            { path: 'mensajeria', component: MensajeriaAdmin },
            { path: 'mensajeria/:id', component: DetalleConversacionAdmin },
        ]
    },

    { path: '**', redirectTo: '' }

];
