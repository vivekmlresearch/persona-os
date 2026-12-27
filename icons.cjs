const icons = require("lucide");
const names =
  "Orbit LayoutDashboard Network Workflow Activity History Bot Blocks FlaskConical Brain ShieldCheck Settings Moon Sun Play Square ArrowUpRight Clock DollarSign CheckCheck ChevronRight X Mail Inbox Calendar Video Newspaper Microscope BookOpen Library Folder FileText Table Presentation Code GitBranch Briefcase GraduationCap Wallet Map CloudSun ListChecks Cloud ChartColumn Heart Lock ClipboardCheck Crown Users MessageSquare Book Kanban Route Coins TriangleAlert Headphones Cpu CircleCheck Menu Download RefreshCw Zap Search FileCheck".split(
    " ",
  );
require("fs").writeFileSync(
  "public/icons.mjs",
  "export default " +
    JSON.stringify(
      Object.fromEntries(
        names.map((name) => [
          name,
          icons[name]
            .map(
              ([tag, attrs]) =>
                "<" +
                tag +
                " " +
                Object.entries(attrs)
                  .map(([k, v]) => k + '="' + v + '"')
                  .join(" ") +
                "/>",
            )
            .join(""),
        ]),
      ),
    ),
);
