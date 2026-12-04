import { type RouteConfig, index, route } from "@react-router/dev/routes";

export default [
  index("routes/home.tsx"),
  route("templates/:slug", "routes/template.tsx"),
] satisfies RouteConfig;
