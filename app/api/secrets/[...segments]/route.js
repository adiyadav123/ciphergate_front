import { createFeatureHandlers } from "@/lib/backend-api.mjs";
import { BACKEND_API_ROUTES } from "@/lib/backend-route-map.mjs";

const handlers = createFeatureHandlers("secrets", BACKEND_API_ROUTES.secrets);

export const GET = handlers.GET;
export const POST = handlers.POST;
export const PUT = handlers.PUT;
export const PATCH = handlers.PATCH;
export const DELETE = handlers.DELETE;
