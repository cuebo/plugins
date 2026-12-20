function serverStatusText(value, label, limit) {
  if (typeof value !== "string" || !value.trim() || value.length > limit) {
    throw new Error(label + "无效");
  }
  return value.trim();
}

function serverStatusNumber(value, label, min, max) {
  if (value == null) return null;
  if (typeof value !== "number" || !isFinite(value) || value < min || value > max) {
    throw new Error(label + "无效");
  }
  return value;
}

registerTool("show_status", function(raw) {
  var input = JSON.parse(raw || "{}");
  var name = serverStatusText(input.name, "服务器名称", 60);
  if (typeof input.online !== "boolean") throw new Error("在线状态无效");
  var system = input.system == null ? "" : serverStatusText(input.system, "系统名称", 80);
  var sampledAt = input.sampled_at == null ? "" : serverStatusText(input.sampled_at, "采样时间", 80);
  var uptime = serverStatusNumber(input.uptime_seconds, "运行时长", 0, 10000000000);
  var cores = serverStatusNumber(input.cpu_cores, "CPU 核数", 1, 4096);
  if (cores !== null && Math.floor(cores) !== cores) throw new Error("CPU 核数无效");
  var cpu = serverStatusNumber(input.cpu_percent, "CPU 使用率", 0, 100);
  var memoryTotal = serverStatusNumber(input.memory_total_gb, "内存总量", 0, 1000000);
  var memory = serverStatusNumber(input.memory_percent, "内存使用率", 0, 100);
  var temperature = serverStatusNumber(input.temperature_c, "温度", -100, 300);
  var upload = serverStatusNumber(input.network_upload_bps, "上传速率", 0, 1000000000000);
  var download = serverStatusNumber(input.network_download_bps, "下载速率", 0, 1000000000000);
  var disk = serverStatusNumber(input.disk_percent, "磁盘使用率", 0, 100);
  var diskTotal = serverStatusNumber(input.disk_total_gb, "磁盘总量", 0, 1000000000);

  if (!input.online && [uptime, cores, cpu, memoryTotal, memory, temperature, upload, download, disk, diskTotal].some(function(v) { return v !== null; })) {
    throw new Error("离线状态不能附带本轮指标");
  }
  if (input.online && [uptime, cores, cpu, memoryTotal, memory, temperature, upload, download, disk, diskTotal].every(function(v) { return v === null; })) {
    throw new Error("缺少实测指标");
  }

  return JSON.stringify({ok:true, name:name, online:input.online, system:system || null,
    sampled_at:sampledAt || null, uptime_seconds:uptime, cpu_cores:cores, cpu_percent:cpu,
    memory_total_gb:memoryTotal, memory_percent:memory, temperature_c:temperature,
    network_upload_bps:upload, network_download_bps:download, disk_percent:disk, disk_total_gb:diskTotal});
});
