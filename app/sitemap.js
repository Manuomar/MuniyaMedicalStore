const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");

export default function sitemap() {
  const now = new Date();
  const routes = [
    { path: "", priority: 1.0, changeFrequency: "daily" },
    { path: "/medicines", priority: 0.9, changeFrequency: "daily" },
    { path: "/compliance", priority: 0.85, changeFrequency: "weekly" },
    { path: "/about", priority: 0.7, changeFrequency: "monthly" },
    { path: "/contact", priority: 0.7, changeFrequency: "monthly" },
    { path: "/policies/privacy", priority: 0.4, changeFrequency: "yearly" },
    { path: "/policies/terms", priority: 0.4, changeFrequency: "yearly" },
    { path: "/policies/returns", priority: 0.4, changeFrequency: "yearly" },
    { path: "/policies/grievance", priority: 0.5, changeFrequency: "monthly" },
  ];

  return routes.map((r) => ({
    url: `${SITE_URL}${r.path}`,
    lastModified: now,
    changeFrequency: r.changeFrequency,
    priority: r.priority,
  }));
}
