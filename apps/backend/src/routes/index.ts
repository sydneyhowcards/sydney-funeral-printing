import express from 'express';
import { AuthRoutes } from '../app/modules/auth/auth.route';
import { UserRoutes } from '../app/modules/user/user.route';
import { AdminRoutes } from '../app/modules/admin/admin.route';
import { CategoryRoutes } from '../app/modules/category/category.route';
import { TemplateRoutes } from '../app/modules/template/template.route';
import { SettingsRoutes } from '../app/modules/settings/settings.route';
import { MediaRoutes } from '../app/modules/media/media.route';
import { UserDesignRoutes } from '../app/modules/userDesign/userDesign.route';
import { CartRoutes } from '../app/modules/cart/cart.route';
import { OrderRoutes } from '../app/modules/order/order.route';
import { HealthRoutes } from '../app/modules/health/health.route';
import { SocialRoutes } from '../app/modules/social/social.route';
import { WebsiteContentRoutes } from '../app/modules/websiteContent/websiteContent.route';
import { CustomFontRoutes } from '../app/modules/customFont/customFont.route';
const router = express.Router();
router.use('/website-content', WebsiteContentRoutes);
router.use('/social', SocialRoutes);
router.use('/fonts', CustomFontRoutes);

const apiRoutes = [
  {
    path: '/health',
    route: HealthRoutes,
  },
  {
    path: '/admins',
    route: AdminRoutes,
  },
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
  {
    path: '/user-designs',
    route: UserDesignRoutes,
  },
  {
    path: '/cart',
    route: CartRoutes,
  },
  {
    path: '/orders',
    route: OrderRoutes,
  },
];

apiRoutes.forEach(route => router.use(route.path, route.route));

export default router;
