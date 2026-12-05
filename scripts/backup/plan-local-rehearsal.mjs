import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const services = ['api', 'db', 'shadow', 'studio', 'inbucket', 'analytics', 'pooler', 'inspector'];
const portStarts = [55410, 55430, 55450, 55470, 55510, 55530, 55550, 55570];

export function planLocalRehearsal({ runId, dockerNames, occupiedPorts }) {
  if (typeof runId !== 'string' || !/^[a-f0-9]{12}$/.test(runId))
    throw Error('Use a fresh 12-digit hexadecimal rehearsal identifier.');
  if (!Array.isArray(dockerNames) || !dockerNames.every(name => typeof name === 'string' && name.length)
    || !Array.isArray(occupiedPorts) || !occupiedPorts.every(port => Number.isInteger(port) && port > 0 && port <= 65535))
    throw Error('Supply explicit local Docker resource names and listening/allocated ports.');
  const occupied = new Set(occupiedPorts);
  const available = portStarts.map(start => Object.fromEntries(services.map((service, i) => [service, start + i])))
    .filter(ports => Object.values(ports).every(port => !occupied.has(port)));
  if (available.length < 2) throw Error('Two disjoint rehearsal port blocks are not available.');
  const make = (role, ports) => {
    const projectId = `fl_rehearsal_${runId}_${role}`;
    if (dockerNames.some(name => name === projectId || name.endsWith('_' + projectId)
      || name.includes('_' + projectId + '_')))
      throw Error(`Rehearsal project identity already exists: ${role}. Generate a new run identifier.`);
    return { role, projectId, host: '127.0.0.1', ports };
  };
  return {
    scope: 'local synthetic Supabase rehearsal',
    planOnly: true,
    portsReserved: false,
    requiresReviewedSchemaOnlyBaseline: true,
    source: make('source', available[0]),
    target: make('target', available[1]),
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  // Read from stdin; never inspect a Docker context, start a stack or open a network connection.
  const input = JSON.parse(readFileSync(0, 'utf8'));
  console.log(JSON.stringify(planLocalRehearsal(input), null, 2));
}
