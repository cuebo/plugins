function dockerShellQuote(value) {
  return "'" + value.replace(/'/g, "'\\''") + "'";
}

function dockerRun(command) {
  // The App routes an omitted environment_id to the Agent's user-selected default.
  var response = JSON.parse(host.call("shell.execute", JSON.stringify({command: command})));
  if (response.truncated) throw new Error("Docker 命令输出已截断，请缩小查询范围");
  if (response.exitCode !== 0) {
    throw new Error((response.output || "Docker 命令失败").trim().slice(0, 500));
  }
  return String(response.output || "").trim();
}

function dockerText(value, label, limit) {
  if (typeof value !== "string" || !value.trim() || value.length > limit) {
    throw new Error(label + "无效");
  }
  return value.trim();
}

function dockerNumber(value, label, max) {
  if (typeof value !== "number" || !isFinite(value) || value < 0 || value > max || Math.floor(value) !== value) {
    throw new Error(label + "无效");
  }
  return value;
}

function dockerPercent(value) {
  if (typeof value !== "string" || !/^\d+(?:\.\d+)?%$/.test(value.trim())) return null;
  var number = Number(value.slice(0, -1));
  return isFinite(number) && number >= 0 && number <= 100000 ? number : null;
}

function dockerNetIO(value) {
  if (typeof value !== "string") return null;
  var parts = value.split(/\s+\/\s+/);
  if (parts.length !== 2 || parts.some(function(part) { return !/^\d+(?:\.\d+)?\s*[A-Za-z]+$/.test(part) || part.length > 24; })) return null;
  return {rx: parts[0], tx: parts[1]};
}

registerTool("list_containers", function() {
  var output = dockerRun("docker ps --all --format '{{json .}}'");
  var lines = output ? output.split("\n") : [];
  var containers = [];
  for (var index = 0; index < lines.length && index < 50; index++) {
    var item = JSON.parse(lines[index]);
    containers.push({id:dockerText(item.ID,"容器 ID",128),name:dockerText(item.Names,"容器名称",256),
      image:dockerText(item.Image,"镜像",512),status:dockerText(item.Status,"状态",256)});
  }
  return JSON.stringify({containers:containers,limited:lines.length > 50});
});

registerTool("show_container", function(raw) {
  var input = JSON.parse(raw || "{}");
  var reference = dockerText(input.container,"容器名称或 ID",128);
  if (!/^[A-Za-z0-9][A-Za-z0-9_.-]*$/.test(reference)) throw new Error("容器名称或 ID 无效");
  var template = '{"id":{{json .Id}},"name":{{json .Name}},"image":{{json .Config.Image}},"state":{{json .State.Status}},"port_count":{{len .NetworkSettings.Ports}},"volume_count":{{len .Mounts}}}';
  var inspected = JSON.parse(dockerRun("docker inspect --type container --format " + dockerShellQuote(template) + " " + dockerShellQuote(reference)));
  var id = dockerText(inspected.id,"容器 ID",128);
  var name = dockerText(inspected.name,"容器名称",256).replace(/^\//, "");
  var image = dockerText(inspected.image,"镜像",512);
  var state = dockerText(inspected.state,"状态",32);
  var portCount = dockerNumber(inspected.port_count,"端口数量",10000);
  var volumeCount = dockerNumber(inspected.volume_count,"卷数量",10000);
  var cpu = null, memory = null, net = null, statsError = null;
  if (state === "running") {
    try {
      var stats = JSON.parse(dockerRun("docker stats --no-stream --format '{{json .}}' " + dockerShellQuote(id)));
      if (typeof stats.ID !== "string" || id.indexOf(stats.ID) !== 0) throw new Error("容器统计结果不匹配");
      cpu = dockerPercent(stats.CPUPerc);
      memory = dockerPercent(stats.MemPerc);
      net = dockerNetIO(stats.NetIO);
    } catch (error) { statsError = String(error.message || error).slice(0, 300); }
  }

  return JSON.stringify({ok:true,id:id,name:name,image:image,state:state,
    cpu_percent:cpu,memory_percent:memory,network_io:net,port_count:portCount,volume_count:volumeCount,stats_error:statsError});
});
