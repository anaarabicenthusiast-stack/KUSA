import serverless from 'serverless-http';
import {createPortalApp} from '../../src/server/portalApp.ts';

const app = createPortalApp();

export const handler = serverless(app);
