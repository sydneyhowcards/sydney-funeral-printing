import express from 'express';
import { AuthRoutes } from '../app/modules/auth/auth.route';
import { UserRoutes } from '../app/modules/user/user.route';
import { CategoryRoutes } from '../app/modules/category/category.route';
import { TemplateRoutes } from '../app/modules/template/template.route';
import { SettingsRoutes } from '../app/modules/settings/settings.route';
import { MediaRoutes } from '../app/modules/media/media.route';
const router = express.Router();

const apiRoutes = [
  {
    path: '/user',
    route: UserRoutes,
  },
  {
    path: '/auth',
    route: AuthRoutes,
  },
  {
    path: '/categories',
    route: CategoryRoutes,
  },
  {
    path: '/templates',
    route: TemplateRoutes,
  },
  {
    path: '/settings',
    route: SettingsRoutes,
  },
  {
    path: '/media',
    route: MediaRoutes,
  },
];

apiRoutes.forEach(route => router.use(route.path, route.route));

export default router;
