function cleanName(value, label) {
  if (typeof value !== "string" || !/^[A-Za-z0-9_.-]{1,100}$/.test(value) || value === "." || value === "..") throw new Error(label + " 无效");
  return encodeURIComponent(value);
}
function repoPath(input) { return "/repos/" + cleanName(input.owner, "owner") + "/" + cleanName(input.repo, "repo"); }
function number(value) { var n = Number(value); if (!Number.isInteger(n) || n < 1 || n > 1000000000) throw new Error("编号无效"); return n; }
function text(value, label, limit, required) {
  if (value == null || value === "") { if (required) throw new Error(label + " 不能为空"); return ""; }
  if (typeof value !== "string" || value.length > limit) throw new Error(label + " 过长或无效");
  return value;
}
function githubRequest(request) {
  var config = JSON.parse(host.config());
  request.auth = "oauth";
  try {
    var oauthResponse = JSON.parse(host.request(JSON.stringify(request)));
    oauthResponse.authMethod = "oauth";
    return oauthResponse;
  } catch (error) {
    if (!config.token || String(error).indexOf("请先连接插件账号") < 0) throw error;
  }
  delete request.auth;
  request.headers.Authorization = "Bearer " + config.token;
  var manualResponse = JSON.parse(host.request(JSON.stringify(request)));
  manualResponse.authMethod = "manual";
  return manualResponse;
}
function githubError(response, fallback) {
  if (response.status === 401) return response.authMethod === "oauth" ?
    "GitHub 网页授权已失效，请在插件设置中重新连接 GitHub" :
    "手动访问令牌无效，请在插件设置中更换令牌，或清除后连接 GitHub";
  return fallback || "GitHub 请求失败";
}
function api(method, path, body) {
  var response = githubRequest({
    method:method, url:"https://api.github.com" + path,
    headers:{"Accept":"application/vnd.github+json",
      "X-GitHub-Api-Version":"2022-11-28", "Content-Type":"application/json"},
    body:body == null ? "" : JSON.stringify(body)
  });
  var data;
  try { data = JSON.parse(response.body || "null"); } catch (_) { data = response.body || ""; }
  if (response.status < 200 || response.status >= 300) return JSON.stringify({ok:false,status:response.status,error:githubError(response, data && data.message)});
  return JSON.stringify({ok:true,status:response.status,data:compact(data)});
}
function compact(data) {
  if (Array.isArray(data)) return data.slice(0,30).map(compact);
  if (!data || typeof data !== "object") return data;
  var keys = ["id","number","name","full_name","private","description","html_url","default_branch","title","state","body","created_at","updated_at","draft","merged","mergeable","head","base","user","login","comments","open_issues_count","merged","sha","message"];
  var out = {};
  keys.forEach(function(k) { if (data[k] !== undefined) {
    if (k === "head" || k === "base") out[k] = data[k] && {ref:data[k].ref,sha:data[k].sha};
    else if (k === "user") out[k] = data[k] && data[k].login;
    else if (k === "body" && typeof data[k] === "string") out[k] = data[k].slice(0,4000);
    else out[k] = data[k];
  }});
  return out;
}
function state(value) { return value === "closed" || value === "all" ? value : "open"; }
registerTool("repos", function(raw) { var a=JSON.parse(raw), p=Math.max(1,Math.min(100,Number(a.page)||1)); return api("GET","/user/repos?sort=updated&per_page=30&page="+p); });
registerTool("issues", function(raw) { var a=JSON.parse(raw); return api("GET",repoPath(a)+"/issues?state="+state(a.state)+"&per_page=30"); });
registerTool("pulls", function(raw) { var a=JSON.parse(raw); return api("GET",repoPath(a)+"/pulls?state="+state(a.state)+"&per_page=30"); });
registerTool("create_issue", function(raw) { var a=JSON.parse(raw); return api("POST",repoPath(a)+"/issues",{title:text(a.title,"标题",256,true),body:text(a.body,"正文",50000,false)}); });
registerTool("comment_issue", function(raw) { var a=JSON.parse(raw); return api("POST",repoPath(a)+"/issues/"+number(a.number)+"/comments",{body:text(a.body,"评论",50000,true)}); });
registerTool("create_pull", function(raw) { var a=JSON.parse(raw); return api("POST",repoPath(a)+"/pulls",{title:text(a.title,"标题",256,true),head:text(a.head,"来源分支",256,true),base:text(a.base,"目标分支",256,true),body:text(a.body,"正文",50000,false)}); });

registerTool("issue", function(raw) { var a=JSON.parse(raw); return api("GET",repoPath(a)+"/issues/"+number(a.number)); });
registerTool("pull", function(raw) { var a=JSON.parse(raw); return api("GET",repoPath(a)+"/pulls/"+number(a.number)); });
registerTool("update_issue", function(raw) { var a=JSON.parse(raw), change={}; if (a.title != null) change.title=text(a.title,"标题",256,true); if (a.body != null) change.body=text(a.body,"正文",50000,false); if (a.state != null) { if (a.state!=="open" && a.state!=="closed") throw new Error("状态无效"); change.state=a.state; } if (!Object.keys(change).length) throw new Error("请指定要修改的字段"); return api("PATCH",repoPath(a)+"/issues/"+number(a.number),change); });
registerTool("merge_pull", function(raw) { var a=JSON.parse(raw), method=a.merge_method||"merge"; if (["merge","squash","rebase"].indexOf(method)<0) throw new Error("合并方式无效"); var change={merge_method:method}; if (a.commit_title != null) change.commit_title=text(a.commit_title,"提交标题",256,true); return api("PUT",repoPath(a)+"/pulls/"+number(a.number)+"/merge",change); });

function profileGraphQL(query, variables) {
  var response = githubRequest({
    method:"POST",url:"https://api.github.com/graphql",
    headers:{"Accept":"application/vnd.github+json",
      "X-GitHub-Api-Version":"2022-11-28","Content-Type":"application/json"},
    body:JSON.stringify({query:query,variables:variables})
  });
  var body;
  try { body = JSON.parse(response.body || "{}"); } catch (_) { body = {}; }
  if (response.status < 200 || response.status >= 300 || !body.data || body.errors && body.errors.length) {
    return {ok:false,status:response.status,error:githubError(response, body.errors && body.errors[0] && body.errors[0].message ||
      body.message || "GitHub 数据查询失败")};
  }
  try {
    var self = body.data && body.data.viewer;
    if (self && self.login && typeof cueboAccountInfo === "object") cueboAccountInfo.publish({username:self.login, displayName:self.name, accountID:self.id});
  } catch (_) {}
  return {ok:true,data:body.data};
}

function repositoryHTTP(path) {
  var response;
  try {
    response = githubRequest({
      method:"GET",url:"https://api.github.com" + path,
      headers:{"Accept":"application/vnd.github+json",
        "X-GitHub-Api-Version":"2022-11-28"}
    });
  } catch (_) { return {ok:false,error:"GitHub 附加数据暂不可用"}; }
  var data;
  try { data = JSON.parse(response.body || "null"); } catch (_) { data = null; }
  if (response.status < 200 || response.status >= 300) {
    return {ok:false,status:response.status,error:githubError(response, data && data.message)};
  }
  return {ok:true,status:response.status,data:data,link:response.link || ""};
}

function repositoryContributorCount(owner, repo) {
  var answer = repositoryHTTP("/repos/" + cleanName(owner,"owner") + "/" + cleanName(repo,"repo") +
    "/contributors?per_page=1&anon=true");
  if (!answer.ok) return null;
  if (answer.status === 204) return 0;
  if (!Array.isArray(answer.data)) return null;
  var lastURL = /<([^>]+)>;\s*rel="last"/.exec(answer.link);
  var last = lastURL && /[?&]page=(\d+)(?:&|$)/.exec(lastURL[1]);
  return last ? Number(last[1]) : answer.data.length;
}

function repositoryTechnology(repo) {
  var names = [];
  function add(name) { if (name && names.indexOf(name) < 0 && names.length < 5) names.push(name); }
  add(repo.primaryLanguage && repo.primaryLanguage.name);
  var blob = repo.packageJSON;
  if (!blob || blob.isTruncated || typeof blob.text !== "string" || blob.text.length > 100000) return names;
  var manifest;
  try { manifest = JSON.parse(blob.text); } catch (_) { return names; }
  var deps = {};
  [manifest.dependencies,manifest.devDependencies,manifest.peerDependencies].forEach(function(group) {
    if (group && typeof group === "object") Object.keys(group).forEach(function(key) { deps[key] = true; });
  });
  [["react","React"],["vue","Vue"],["next","Next.js"],["vite","Vite"],
    ["tailwindcss","Tailwind"],["storybook","Storybook"],["svelte","Svelte"],
    ["@angular/core","Angular"],["nuxt","Nuxt"]].forEach(function(item) {
    if (deps[item[0]] || item[0] === "storybook" && Object.keys(deps).some(function(key) {
      return key.indexOf("@storybook/") === 0;
    })) add(item[1]);
  });
  return names;
}

registerTool("repo_card", function(raw) {
  var input = JSON.parse(raw || "{}");
  var owner = text(input.owner,"owner",100,true), repoName = text(input.repo,"repo",100,true);
  cleanName(owner,"owner"); cleanName(repoName,"repo");
  var query = "query($owner:String!,$repo:String!){repository(owner:$owner,name:$repo){" +
    "name nameWithOwner description url isPrivate stargazerCount forkCount " +
    "issues(states:OPEN){totalCount} pullRequests(states:OPEN){totalCount} watchers{totalCount} " +
    "primaryLanguage{name} licenseInfo{spdxId name} latestRelease{tagName} pushedAt " +
    "branches:refs(refPrefix:\"refs/heads/\",first:1){totalCount} " +
    "tags:refs(refPrefix:\"refs/tags/\",first:1){totalCount}}}";
  var answer = profileGraphQL(query,{owner:owner,repo:repoName});
  if (!answer.ok) return JSON.stringify(answer);
  var repository = answer.data.repository;
  if (!repository) return JSON.stringify({ok:false,error:"未找到仓库，或当前令牌无权访问"});
  try {
    var packageAnswer = profileGraphQL("query($owner:String!,$repo:String!){repository(owner:$owner,name:$repo){" +
      "packageJSON:object(expression:\"HEAD:package.json\"){... on Blob{text isTruncated}}}}",
      {owner:owner,repo:repoName});
    if (packageAnswer.ok && packageAnswer.data.repository) {
      repository.packageJSON = packageAnswer.data.repository.packageJSON;
    }
  } catch (_) { /* Repository metadata is still useful without package.json. */ }
  var parts = repository.nameWithOwner.split("/");
  var canonicalOwner = parts[0] || owner, canonicalRepo = parts[1] || repoName;
  var contributors = repositoryContributorCount(canonicalOwner,canonicalRepo);
  var activity = repositoryHTTP("/repos/" + cleanName(canonicalOwner,"owner") + "/" +
    cleanName(canonicalRepo,"repo") + "/stats/participation");
  var weekly = activity.ok && activity.status === 200 && activity.data &&
    Array.isArray(activity.data.all) ? activity.data.all.slice(-6) : [];
  var counts = weekly.map(function(value) { return Math.max(0,Number(value) || 0); });
  var daily = repositoryHTTP("/repos/" + cleanName(canonicalOwner,"owner") + "/" +
    cleanName(canonicalRepo,"repo") + "/stats/commit_activity");
  var days = [], commitTotal = 0;
  if (daily.ok && daily.status === 200 && Array.isArray(daily.data)) {
    daily.data.slice(-52).forEach(function(week) {
      if (!Number.isFinite(week.week) || !Array.isArray(week.days) || week.days.length !== 7) return;
      week.days.forEach(function(rawCount,index) {
        var date = new Date((week.week + index * 86400) * 1000);
        var value = Math.max(0,Number(rawCount) || 0);
        if (!Number.isFinite(date.getTime())) return;
        days.push({date:date.toISOString().slice(0,10),value:value});
        commitTotal += value;
      });
    });
  }
  var stack = repositoryTechnology(repository);
  var license = repository.licenseInfo && repository.licenseInfo.spdxId;
  if (!license || license === "NOASSERTION") license = repository.licenseInfo && repository.licenseInfo.name || "未标注";
  return JSON.stringify({ok:true,repository:repository.nameWithOwner,url:repository.url,
    description:repository.description || null,private:repository.isPrivate,license:license,
    branches:repository.branches.totalCount,tags:repository.tags.totalCount,pushed_at:repository.pushedAt,
    stars:repository.stargazerCount,forks:repository.forkCount,open_issues:repository.issues.totalCount,
    open_pull_requests:repository.pullRequests.totalCount,watchers:repository.watchers.totalCount,
    contributors:contributors,primary_language:repository.primaryLanguage && repository.primaryLanguage.name || null,
    latest_release:repository.latestRelease && repository.latestRelease.tagName || null,
    technologies:stack,weekly_commit_counts:counts,
    weekly_activity_available:counts.length > 0,daily_activity_available:days.length > 0,
    daily_commits:input.include_daily === true ? days : undefined,
    commits_last_year:days.length ? commitTotal : null});
});

registerTool("profile_card", function(raw) {
  var input = JSON.parse(raw || "{}");
  var firstQuery = "query($cursor:String){viewer{login name bio location avatarUrl(size:128) url followers{totalCount} following{totalCount} " +
    "repositories(first:100,after:$cursor,ownerAffiliations:[OWNER],privacy:PUBLIC){" +
    "totalCount pageInfo{hasNextPage endCursor} nodes{stargazerCount primaryLanguage{name}}} " +
    "contributionsCollection{contributionCalendar{weeks{contributionDays{date contributionCount}}}}}}";
  var pageQuery = "query($cursor:String){viewer{repositories(first:100,after:$cursor,ownerAffiliations:[OWNER],privacy:PUBLIC){" +
    "totalCount pageInfo{hasNextPage endCursor} nodes{stargazerCount primaryLanguage{name}}}}}";
  var answer = profileGraphQL(firstQuery,{cursor:null});
  if (!answer.ok) return JSON.stringify(answer);
  var viewer = answer.data.viewer;
  if (!viewer || !viewer.login || !viewer.repositories || !viewer.contributionsCollection) {
    return JSON.stringify({ok:false,error:"GitHub 未返回完整的个人概览"});
  }
  var repositories = viewer.repositories;
  var nodes = repositories.nodes || [];
  var page = 1;
  while (repositories.pageInfo && repositories.pageInfo.hasNextPage && page < 10) {
    if (!repositories.pageInfo.endCursor) break;
    answer = profileGraphQL(pageQuery,{cursor:repositories.pageInfo.endCursor});
    if (!answer.ok) return JSON.stringify(answer);
    repositories = answer.data.viewer && answer.data.viewer.repositories;
    if (!repositories) return JSON.stringify({ok:false,error:"GitHub 仓库分页数据不完整"});
    nodes = nodes.concat(repositories.nodes || []);
    page++;
  }
  var complete = !repositories.pageInfo || !repositories.pageInfo.hasNextPage;
  var stars = 0;
  var languages = {};
  nodes.forEach(function(repo) {
    if (!repo) return;
    stars += Number(repo.stargazerCount) || 0;
    if (repo.primaryLanguage && repo.primaryLanguage.name) {
      var name = repo.primaryLanguage.name;
      languages[name] = (languages[name] || 0) + 1;
    }
  });
  var topLanguages = Object.keys(languages).sort(function(a,b) {
    return languages[b] - languages[a] || a.localeCompare(b);
  }).slice(0,4);

  var calendar = viewer.contributionsCollection.contributionCalendar;
  if (!calendar || !calendar.weeks) return JSON.stringify({ok:false,error:"GitHub 未返回贡献日历"});
  var today = new Date();
  var year = today.getUTCFullYear();
  var yearPrefix = String(year) + "-";
  var allDays = [];
  calendar.weeks.forEach(function(week) {
    (week.contributionDays || []).forEach(function(day) {
      if (day && /^\d{4}-\d{2}-\d{2}$/.test(day.date)) allDays.push(day);
    });
  });
  allDays.sort(function(a,b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
  var byDate = {};
  var yearDays = [];
  var contributions = 0;
  allDays.forEach(function(day) {
    var count = Math.max(0,Number(day.contributionCount) || 0);
    byDate[day.date] = count;
    if (day.date.slice(0,5) === yearPrefix) {
      contributions += count;
      if (input.include_daily === true) yearDays.push({date:day.date,value:count});
    }
  });
  var streak = 0;
  for (var i=allDays.length-1; i>=0; i--) {
    if (i === allDays.length-1 && !byDate[allDays[i].date]) continue;
    if (!byDate[allDays[i].date]) break;
    streak++;
  }
  var avatar = typeof viewer.avatarUrl === "string" && /^https:\/\//.test(viewer.avatarUrl) ? viewer.avatarUrl : "";
  var bio = typeof viewer.bio === "string" ? viewer.bio.trim().slice(0,180) : "";
  var location = typeof viewer.location === "string" ? viewer.location.trim().slice(0,80) : "";
  return JSON.stringify({ok:true,login:viewer.login,name:viewer.name,url:viewer.url,avatar_url:avatar,
    bio:bio,location:location,followers:viewer.followers.totalCount,following:viewer.following.totalCount,
    repository_scope:"owned_public",repositories:viewer.repositories.totalCount,
    repository_stats_complete:complete,stars:stars,top_languages:topLanguages,
    contributions_year:year,contributions:contributions,streak_days:streak,
    daily_contributions:input.include_daily === true ? yearDays : undefined});
});
