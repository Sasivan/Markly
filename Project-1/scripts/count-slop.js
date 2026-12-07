const fs = require("fs");
const path = require("path");

const IGNORED = ["node_modules", ".next", ".git", "dist", "build", "tests", ".agents"];

function getFiles(dir, includeCss = true) {
  let results = [];
  if (!fs.existsSync(dir)) return results;
  const list = fs.readdirSync(dir);
  for (const file of list) {
    const full = path.join(dir, file);
    if (IGNORED.some((ign) => full.includes(ign))) continue;
    const stat = fs.statSync(full);
    if (stat && stat.isDirectory()) {
      results = results.concat(getFiles(full, includeCss));
    } else if ((includeCss ? /\.(tsx|ts|jsx|js|css)$/ : /\.(tsx|ts|jsx|js)$/).test(file)) {
      results.push(full);
    }
  }
  return results;
}

const uiFiles = [...getFiles("components"), ...getFiles("app")];
const codeFiles = [
  ...getFiles("components", false),
  ...getFiles("app", false),
  ...getFiles("lib", false),
  ...getFiles("server", false),
];

const metrics = {
  generatedAt: new Date().toISOString(),
  emojis: { count: 0, files: {} },
  transitionAll: { count: 0, files: {} },
  uppercase: { count: 0, files: {} },
  arbitraryPx: { count: 0, files: {} },
  animations: { count: 0, files: {} },
  hoverScale: { count: 0, files: {} },
  gradientClasses: { count: 0, files: {} },
  hexInClassName: { count: 0, files: {} },
  hexLiteralsInTsx: { count: 0, files: {} },
  arbitraryZIndex: { count: 0, files: {} },
  divOnClick: { count: 0, files: {} },
  anyUsage: { count: 0, files: {} },
  consoleCalls: { count: 0, files: {} },
};

const reTransitionAll = /\btransition-all\b/g;
const reUppercase = /\buppercase\b/g;
const reArbitraryPx = /\[\d+(\.\d+)?px\]/g;
const reAnimations = /\banimate-(pulse|ping|bounce)\b/g;
const reHoverScale = /\bhover:scale(-\d+)?\b/g;
const reGradientClasses = /\b(bg-gradient-[a-z0-9-]+|from-[a-z0-9-]+|via-[a-z0-9-]+|to-[a-z0-9-]+)\b/g;
const emojiRegex = /(\p{Extended_Pictographic}|\p{Emoji_Presentation})/gu;
const reHexClassName = /\b(?:bg|text|border|fill|stroke|ring|outline|from|via|to)-\[#[0-9a-fA-F]{3,8}\]/g;
const reHexLiteral = /#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/g;
const reArbitraryZ = /\bz-\[\d+\]/g;
const reDivOnClick = /<div\b[^>]*\bonClick\b/g;
const reAnyUsage = /:\s*any\b|\bas\s+any\b|<any>|Array<any>/g;
const reConsoleCalls = /\bconsole\.(?:log|warn|error|info|debug)\(/g;

function record(bucket, relPath, matches) {
  if (matches && matches.length > 0) {
    bucket.count += matches.length;
    bucket.files[relPath] = matches.length;
  }
}

for (const file of uiFiles) {
  const content = fs.readFileSync(file, "utf8");
  const relPath = path.relative(process.cwd(), file).replace(/\\/g, "/");

  record(metrics.transitionAll, relPath, content.match(reTransitionAll));
  record(metrics.uppercase, relPath, content.match(reUppercase));
  record(metrics.arbitraryPx, relPath, content.match(reArbitraryPx));
  record(metrics.animations, relPath, content.match(reAnimations));
  record(metrics.hoverScale, relPath, content.match(reHoverScale));
  record(metrics.gradientClasses, relPath, content.match(reGradientClasses));
  record(metrics.hexInClassName, relPath, content.match(reHexClassName));
  record(metrics.arbitraryZIndex, relPath, content.match(reArbitraryZ));
  record(metrics.divOnClick, relPath, content.match(reDivOnClick));

  if (!relPath.endsWith("globals.css")) {
    record(metrics.hexLiteralsInTsx, relPath, content.match(reHexLiteral));
  }

  const emojiMatches = content.match(emojiRegex) || [];
  if (emojiMatches.length > 0) {
    metrics.emojis.count += emojiMatches.length;
    metrics.emojis.files[relPath] = {
      count: emojiMatches.length,
      sample: [...new Set(emojiMatches)].slice(0, 10).join(" "),
    };
  }
}

for (const file of codeFiles) {
  const content = fs.readFileSync(file, "utf8");
  const relPath = path.relative(process.cwd(), file).replace(/\\/g, "/");

  record(metrics.anyUsage, relPath, content.match(reAnyUsage));
  record(metrics.consoleCalls, relPath, content.match(reConsoleCalls));
}

const args = process.argv.slice(2);
const wantJson = args.includes("--json");
const writeBaseline = args.includes("--write-baseline");

const summary = {
  generatedAt: metrics.generatedAt,
  counts: {
    emojis: metrics.emojis.count,
    transitionAll: metrics.transitionAll.count,
    uppercase: metrics.uppercase.count,
    arbitraryPx: metrics.arbitraryPx.count,
    animations: metrics.animations.count,
    hoverScale: metrics.hoverScale.count,
    gradientClasses: metrics.gradientClasses.count,
    hexInClassName: metrics.hexInClassName.count,
    hexLiteralsInTsx: metrics.hexLiteralsInTsx.count,
    arbitraryZIndex: metrics.arbitraryZIndex.count,
    divOnClick: metrics.divOnClick.count,
    anyUsage: metrics.anyUsage.count,
    consoleCalls: metrics.consoleCalls.count,
  },
  metrics,
};

if (writeBaseline) {
  const baselinePath = path.resolve(process.cwd(), "..", "docs", "baseline-metrics.json");
  fs.writeFileSync(baselinePath, JSON.stringify(summary, null, 2) + "\n", "utf8");
}

if (wantJson) {
  console.log(JSON.stringify(summary, null, 2));
} else {
  console.log("=== UNSLOP & CODE HYGIENE BASELINE AUDIT ===");
  console.log(`1. Emoji characters in UI strings: ${summary.counts.emojis}`);
  console.log(`2. transition-all: ${summary.counts.transitionAll}`);
  console.log(`3. uppercase: ${summary.counts.uppercase}`);
  console.log(`4. arbitrary px values like [13px]: ${summary.counts.arbitraryPx}`);
  console.log(`5. animate-pulse/ping/bounce: ${summary.counts.animations}`);
  console.log(`6. hover:scale: ${summary.counts.hoverScale}`);
  console.log(`7. gradient classes: ${summary.counts.gradientClasses}`);
  console.log(`8. hardcoded hex in className ([#...]): ${summary.counts.hexInClassName}`);
  console.log(`9. hardcoded hex literals in TSX/TS: ${summary.counts.hexLiteralsInTsx}`);
  console.log(`10. arbitrary z-[N]: ${summary.counts.arbitraryZIndex}`);
  console.log(`11. <div onClick>: ${summary.counts.divOnClick}`);
  console.log(`12. TypeScript any usage (components/app/lib/server): ${summary.counts.anyUsage}`);
  console.log(`13. console.* calls (components/app/lib/server): ${summary.counts.consoleCalls}`);

  const showTop = (title, filesMap) => {
    console.log(`\n=== ${title} ===`);
    Object.entries(filesMap)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .forEach(([f, c]) => console.log(`  ${f}: ${c}`));
  };

  showTop("TOP ARBITRARY PX HOTSPOTS", metrics.arbitraryPx.files);
  showTop("TOP HEX LITERAL HOTSPOTS", metrics.hexLiteralsInTsx.files);
  showTop("TOP ANY USAGE HOTSPOTS", metrics.anyUsage.files);
  showTop("TOP CONSOLE.* HOTSPOTS", metrics.consoleCalls.files);

  if (writeBaseline) {
    console.log("\nWrote ../docs/baseline-metrics.json");
  }
}
