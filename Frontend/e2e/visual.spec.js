import { expect, test } from "@playwright/test";

const widths = [360, 390, 768, 1280];
const languages = ["te", "en"];
const opportunity = {
  _id: "visual-opportunity-1",
  type: "training",
  category: "Computer",
  title: { en: "Community Digital Skills Training", te: "సమాజ డిజిటల్ నైపుణ్య శిక్షణ" },
  summary: {
    en: "A practical course with guided lessons and local mentoring.",
    te: "మార్గదర్శక పాఠాలు, స్థానిక సహాయంతో ప్రాయోగిక శిక్షణ.",
  },
  description: {
    en: "A sample training description for visual verification.",
    te: "దృశ్య ధృవీకరణ కోసం నమూనా శిక్షణ వివరాలు.",
  },
  itda: { _id: "visual-itda-1", name: "Paderu" },
  eligibility: {
    minAge: 18,
    maxAge: 30,
    qualifications: ["graduate"],
    gender: "all",
  },
  location: { isOnline: true },
  lastDate: "2026-12-30T00:00:00.000Z",
  startDate: "2027-01-15T00:00:00.000Z",
  status: "published",
  publishedAt: "2026-11-01T00:00:00.000Z",
  attachments: [],
};

const youth = {
  _id: "visual-youth-1",
  fullName: "Sita Sample",
  dob: "2002-05-14T00:00:00.000Z",
  gender: "female",
  mobile: "9000000001",
  email: "sita@example.test",
  itda: { _id: "visual-itda-1", name: "Paderu" },
  district: { _id: "visual-district-1", name: "Alluri Sitharama Raju" },
  mandal: { _id: "visual-mandal-1", name: "Paderu" },
  educationQualification: "graduate",
  interests: ["Computer"],
  notificationPreferences: {
    web: true,
    email: true,
    sms: false,
    whatsapp: false,
    push: false,
  },
};

const notifications = [
  {
    _id: "visual-notification-1",
    title: opportunity.title,
    body: opportunity.summary,
    kind: "opportunity_published",
    opportunity,
    createdAt: "2026-11-01T00:00:00.000Z",
    isRead: false,
  },
];

function envelope(data, status = 200) {
  return {
    status,
    contentType: "application/json",
    body: JSON.stringify({ success: true, message: "OK", data }),
  };
}

async function mockBackend(page) {
  await page.route("**/api/**", async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname.replace(/^\/api\/?/, "");
    const method = route.request().method();
    let data = {
      items: [],
      pagination: { total: 0, page: 1, limit: 10, totalPages: 1 },
    };

    if (method === "POST" && path === "auth/demo-youth") {
      return route.fulfill(
        envelope({
          accessToken: "visual-access-token",
          refreshToken: "visual-refresh-token",
          user: { id: youth._id, role: "youth", fullName: youth.fullName },
        }),
      );
    }
    if (method === "POST" && path === "auth/login") {
      const payload = route.request().postDataJSON();
      const isAdmin = payload?.identifier === "admin@example.test";
      return route.fulfill(
        envelope({
          accessToken: "visual-access-token",
          refreshToken: "visual-refresh-token",
          user: {
            id: isAdmin ? "visual-admin-1" : youth._id,
            role: isAdmin ? "state_admin" : "youth",
            fullName: isAdmin ? "Sample Administrator" : youth.fullName,
          },
        }),
      );
    }
    if (method === "GET" && path === "stats") {
      return route.fulfill(
        envelope({
          registeredYouth: 12480,
          activeTrainings: 36,
          itdasCovered: 8,
        }),
      );
    }
    if (method === "GET" && path === "itdas") {
      return route.fulfill(
        envelope({
          items: [
            {
              _id: "visual-itda-1",
              name: "Paderu",
              nameTe: "పాడేరు",
              slug: "paderu",
              isActive: true,
            },
          ],
          pagination: { total: 1, page: 1, limit: 10, totalPages: 1 },
        }),
      );
    }
    if (method === "GET" && /^itdas\/[^/]+$/.test(path)) {
      return route.fulfill(
        envelope({
          ...youth.itda,
          _id: "visual-itda-1",
          nameTe: "పాడేరు",
          projectOfficerName: "Sample Officer",
          officeAddress: "Paderu, Andhra Pradesh",
        }),
      );
    }
    if (method === "GET" && /^opportunities\/[^/]+$/.test(path))
      return route.fulfill(envelope(opportunity));
    if (method === "GET" && path === "opportunities") {
      return route.fulfill(
        envelope({
          items: [opportunity],
          pagination: { total: 1, page: 1, limit: 6, totalPages: 1 },
        }),
      );
    }
    if (method === "GET" && path === "users/me")
      return route.fulfill(envelope(youth));
    if (method === "GET" && path === "applications/me")
      return route.fulfill(
        envelope({
          items: [],
          pagination: { total: 0, page: 1, limit: 10, totalPages: 1 },
        }),
      );
    if (method === "GET" && path === "opportunities/recommended")
      return route.fulfill(
        envelope({
          items: [opportunity],
          pagination: { total: 1, page: 1, limit: 6, totalPages: 1 },
        }),
      );
    if (method === "GET" && path === "notifications/unread-count")
      return route.fulfill(envelope({ count: 1 }));
    if (method === "GET" && path === "notifications")
      return route.fulfill(
        envelope({
          items: notifications,
          unreadCount: 1,
          pagination: { total: 1, page: 1, limit: 50, totalPages: 1 },
        }),
      );
    if (method === "GET" && path === "analytics/dashboard") {
      data = {
        demographics: {
          totalRegisteredYouth: 12480,
          youthByItda: [],
          ageDistribution: [
            { ageGroup: "18–24", count: 6200 },
            { ageGroup: "25–30", count: 6280 },
          ],
          qualificationDistribution: [],
        },
        applicationsFunnel: {
          totalApplications: 2400,
          applied: 2400,
          shortlisted: 600,
          selected: 250,
          rejected: 100,
        },
        opportunities: { activeOpportunities: 36 },
        notificationRates: { totalLogs: 9000 },
      };
      return route.fulfill(envelope(data));
    }
    return route.fulfill(envelope(data));
  });
}

function sceneUrl(path, language) {
  return `${path}?__visualLanguage=${language}`;
}

async function openScene(page, scene, language) {
  if (scene === "home") return page.goto(sceneUrl("/", language));
  if (scene === "opportunities")
    return page.goto(sceneUrl("/opportunities", language));
  if (scene === "opportunity-detail")
    return page.goto(sceneUrl("/opportunities/visual-opportunity-1", language));
  if (scene === "login") return page.goto(sceneUrl("/login", language));
  if (scene === "register-step-1")
    return page.goto(sceneUrl("/register", language));
  if (scene === "youth-dashboard" || scene === "notifications") {
    await page.goto(sceneUrl("/login", language));
    await page.locator('input[name="identifier"]').fill("9000000001");
    await page.locator('input[name="password"]').fill("VisualTest123");
    await page.locator('form button[type="submit"]').click();
    await expect(page).toHaveURL(/\/dashboard$/);
    if (scene === "notifications") {
      await page.evaluate(() => {
        window.history.pushState({}, "", "/notifications");
        window.dispatchEvent(new PopStateEvent("popstate"));
      });
    }
    return undefined;
  }
  if (scene === "admin-dashboard") {
    await page.goto(sceneUrl("/login", language));
    await page.locator('input[name="identifier"]').fill("admin@example.test");
    await page.locator('input[name="password"]').fill("VisualTest123");
    await page.locator('form button[type="submit"]').click();
    await expect(page).toHaveURL(/\/admin\/dashboard$/);
  }
}

for (const scene of [
  "home",
  "opportunities",
  "opportunity-detail",
  "login",
  "register-step-1",
  "youth-dashboard",
  "notifications",
  "admin-dashboard",
]) {
  test(`visual baseline: ${scene}`, async ({ page }) => {
    test.setTimeout(120_000);
    await mockBackend(page);
    await page.addInitScript(() => {
      const url = new URL(window.location.href);
      const language = url.searchParams.get("__visualLanguage");
      if (language === "te" || language === "en") {
        window.localStorage.setItem("yuvatha-language", language);
        url.searchParams.delete("__visualLanguage");
        window.history.replaceState(
          {},
          "",
          `${url.pathname}${url.search}${url.hash}`,
        );
      }
    });
    for (const language of languages) {
      for (const width of widths) {
        await page.setViewportSize({ width, height: 900 });
        await openScene(page, scene, language);
        await expect(
          page.getByRole("heading", { level: 1 }).first(),
        ).toBeVisible();
        if (["home", "opportunities", "opportunity-detail"].includes(scene)) {
          await expect(
            page
              .getByText(
                language === "te"
                  ? "సమాజ డిజిటల్ నైపుణ్య శిక్షణ"
                  : "Community Digital Skills Training",
              )
              .first(),
          ).toBeVisible();
        }
        await page.evaluate(() => document.fonts.ready);
        await expect(page).toHaveScreenshot(
          `${scene}-${language}-${width}.png`,
          // Font and chart rasterization can vary slightly across Windows updates.
          { fullPage: true, animations: "disabled", maxDiffPixelRatio: 0.0025 },
        );
      }
    }
  });
}
