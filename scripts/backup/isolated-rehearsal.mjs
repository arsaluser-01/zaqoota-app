import { spawnSync } from 'node:child_process';

const engine = 'npipe:////./pipe/dockerDesktopLinuxEngine';
const image = 'public.ecr.aws/supabase/postgres:17.11.0.011';
const inspectFormat = [
  '{{json .Id}}', '{{json .Name}}', '{{json .Created}}', '{{json .Config.Image}}',
  '{{json (index .Config.Labels "org.foodlantern.rehearsal")}}',
  '{{json .State.Running}}', '{{json .HostConfig.NetworkMode}}',
  '{{json .HostConfig.AutoRemove}}', '{{json .HostConfig.Privileged}}',
  '{{json .HostConfig.PortBindings}}', '{{json .HostConfig.Binds}}',
  '{{json .Mounts}}', '{{json .HostConfig.Tmpfs}}',
].join('\n');

export function usesIsolatedRehearsal(env) {
  return env.ZAQOOTA_REHEARSAL_RUN !== undefined || env.ZAQOOTA_REHEARSAL_ROLE !== undefined;
}

export function inspectIsolatedRehearsal(env, requiredRole, run = spawnSync, now = Date.now()) {
  const id = env.ZAQOOTA_DOCKER_DB_CONTAINER;
  const nonce = env.ZAQOOTA_REHEARSAL_RUN;
  const role = env.ZAQOOTA_REHEARSAL_ROLE;
  const denied = () => { throw Error('Unapproved isolated rehearsal database'); };
  if (env.ZAQOOTA_LOCAL_FIXTURE !== 'YES' ||
      !['127.0.0.1', 'localhost'].includes(env.PGHOST) ||
      env.PGDATABASE !== 'postgres' || env.PGUSER !== 'postgres' ||
      env.PGHOSTADDR || env.PGSERVICE || env.PGSERVICEFILE ||
      !/^[a-f0-9]{20}$/.test(nonce ?? '') ||
      !/^[a-f0-9]{64}$/.test(id ?? '') ||
      !['source', 'target'].includes(role) ||
      (requiredRole !== undefined && requiredRole !== role) ||
      (env.ZAQOOTA_DOCKER !== undefined && env.ZAQOOTA_DOCKER !== 'docker')) denied();
  const prefix = ['--host', engine];
  const result = run('docker', [...prefix, 'inspect', '--type', 'container', '--format', inspectFormat, id], {
    encoding: 'utf8', timeout: 5000, windowsHide: true, maxBuffer: 8192, shell: false,
  });
  if (result.error || result.status !== 0) denied();
  let fields;
  try { fields = result.stdout.trim().split(/\r?\n/).map(line => JSON.parse(line)); } catch { denied(); }
  if (fields.length !== 13) denied();
  const [actualId, name, created, actualImage, owner, running, net, autoRemove,
    privileged, exposedPorts, binds, extraMounts, tmpfs] = fields;
  const age = now - Date.parse(created);
  const expectedTitle = 'flqa-proof-' + nonce;
  if (actualId !== id || name !== '/' + expectedTitle + '-' + role + '-db' ||
      owner !== expectedTitle || actualImage !== image || running !== true ||
      !Number.isFinite(age) || age < 0 || age > 90 * 60 * 1000 ||
      net !== 'none' || autoRemove !== true || privileged !== false ||
      Object.keys(exposedPorts ?? {}).length || binds?.length || !Array.isArray(extraMounts) ||
      extraMounts.some(mount => mount?.Type !== 'tmpfs' || mount?.Destination !== '/var/lib/postgresql/data') ||
      !Object.hasOwn(tmpfs ?? {}, '/var/lib/postgresql/data') ||
      Object.keys(tmpfs).length !== 1) denied();
  return { binary: 'docker', prefix, id };
}
