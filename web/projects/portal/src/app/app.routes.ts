import { Routes } from '@angular/router';
import { ownerAuthGuard } from './guards/owner-auth.guard';
import { AdminLoginComponent } from './pages/admin-login.component';
import { AdminShellComponent } from './pages/admin-shell.component';
import { HomeAboutComponent } from './pages/home-about.component';
import { JournalDetailComponent } from './pages/journal-detail.component';
import { JournalListComponent } from './pages/journal-list.component';
import { ProjectDetailComponent } from './pages/project-detail.component';
import { ProjectsListComponent } from './pages/projects-list.component';

export const routes: Routes = [
  { path: '', component: HomeAboutComponent },
  { path: 'projects', component: ProjectsListComponent },
  { path: 'projects/:slug', component: ProjectDetailComponent },
  { path: 'journal', component: JournalListComponent },
  { path: 'journal/:slug', component: JournalDetailComponent },
  { path: 'admin/login', component: AdminLoginComponent },
  { path: 'admin', component: AdminShellComponent, canActivate: [ownerAuthGuard] },
  { path: '**', redirectTo: '' },
];
