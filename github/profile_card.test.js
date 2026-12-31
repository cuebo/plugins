const assert = require("assert");
const fs = require("fs");
const vm = require("vm");

const tools = {};
let cardCalls = 0;
let requests = 0;
const today = new Date();
const days = [];
for (let offset = 370; offset >= 0; offset--) {
  const date = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - offset));
  days.push({
    date: date.toISOString().slice(0, 10),
    contributionCount: offset < 2 ? 3 : offset % 9 === 0 ? 1 : 0,
    contributionLevel: offset < 2 ? "FOURTH_QUARTILE" : offset % 9 === 0 ? "FIRST_QUARTILE" : "NONE",
  });
}
const firstRepositories = Array.from({length: 100}, (_, index) => ({
  stargazerCount: 1,
  primaryLanguage: {name: index < 70 ? "Python" : index < 90 ? "TypeScript" : "Rust"},
}));
const secondRepositories = Array.from({length: 28}, () => ({
  stargazerCount: 2,
  primaryLanguage: {name: "Go"},
}));
const host = {
  config: () => JSON.stringify({token: "test-token"}),
  request: raw => {
    const request = JSON.parse(raw);
    if (request.method === "GET") {
      return JSON.stringify({status: 200, body: JSON.stringify([{name: "example", stargazers_count: 5}])});
    }
    assert.strictEqual(request.url, "https://api.github.com/graphql");
    const body = JSON.parse(request.body);
    requests++;
    if (!body.variables.cursor) {
      assert(body.query.includes("bio location"));
      return JSON.stringify({status: 200, body: JSON.stringify({data: {viewer: {
        login: "devuser", name: "Developer Name",
        bio: "Building useful tools", location: "Shanghai, China", url: "https://github.com/devuser",
        avatarUrl: "https://avatars.githubusercontent.com/u/1?v=4",
        followers: {totalCount: 860}, following: {totalCount: 120},
        repositories: {
          totalCount: 128,
          pageInfo: {hasNextPage: true, endCursor: "next"},
          nodes: firstRepositories,
        },
        contributionsCollection: {
          contributionCalendar: {weeks: [{contributionDays: days}]},
        },
      }}})});
    }
    assert.strictEqual(body.variables.cursor, "next");
    return JSON.stringify({status: 200, body: JSON.stringify({data: {viewer: {
      repositories: {
        totalCount: 128,
        pageInfo: {hasNextPage: false, endCursor: null},
        nodes: secondRepositories,
      },
    }}})});
  },
  ui: () => { cardCalls++; },
};
vm.runInNewContext(require("../scripts/test-plugin-source.cjs")(__dirname), {
  host,
  registerTool: (name, run) => { tools[name] = run; },
  JSON, Date, Math, Number, Object, String, isFinite,
});
const result = JSON.parse(tools.profile_card("{}"));
assert.strictEqual(result.ok, true);
assert.strictEqual(result.login, "devuser");
assert.strictEqual(result.repository_stats_complete, true);
assert.strictEqual(requests, 2);
assert.strictEqual(result.repositories, 128);
assert.strictEqual(result.stars, 156);
assert.strictEqual(result.followers, 860);
assert.strictEqual(result.following, 120);
assert.strictEqual(result.location, "Shanghai, China");
assert.strictEqual(result.bio, "Building useful tools");
assert.strictEqual(result.url, "https://github.com/devuser");
assert.deepStrictEqual(result.top_languages, ["Python", "Go", "TypeScript", "Rust"]);
assert.strictEqual(result.streak_days, 2);
const thisYear = days.filter(day => day.date.startsWith(String(today.getUTCFullYear())));
assert.strictEqual(result.contributions, thisYear.reduce((sum, day) => sum + day.contributionCount, 0));
assert(!("daily_contributions" in result));
assert(!("shown" in result));
const detail = JSON.parse(tools.profile_card(JSON.stringify({include_daily:true})));
assert.deepStrictEqual(detail.daily_contributions, thisYear.map(day => ({date:day.date, value:day.contributionCount})));
assert(JSON.parse(tools.repos("{}")).ok);
assert.strictEqual(cardCalls, 0);
console.log("github profile data mock passed");
