export const pocketPalRulesRepository = 'a-ghorbani/pocketpal-device-rules';
export const pocketPalRulesConsumer = 'https://github.com/a-ghorbani/pocketpal-ai/blob/ae0e943826e4fb50248a78fab2707c66bf660ac5/src/services/deviceRules/rules.ts';

const publishedRuleFiles = new Map([
  [pocketPalRulesRepository, ['rules.android.v2.json', 'rules.ios.v2.json']],
]);
const platformRule = /^rules\.(android|ios)\.v2\.json$/;
const sparkModel = /^spark-x2\.([56])-(1\.7b|4b)$/i;

// A valid manifest only counts when a public client is known to read it.
export function deviceRuleFiles(repository) {
  return publishedRuleFiles.get(repository.toLowerCase()) ?? [];
}

export function readDeviceRulesProof(source, path) {
  const platform = path.match(platformRule)?.[1];
  if (!platform) return null;
  let rules;
  try {
    rules = JSON.parse(source);
  } catch {
    return null;
  }
  if (rules?.platform !== platform || !/^2\.\d+\.\d+$/.test(rules.schema_version) || !rules.classifier) return null;

  const candidates = Object.entries(rules.tiers ?? {}).flatMap(([tier, data]) => {
    if (!Array.isArray(data?.candidates)) return [];
    return data.candidates.flatMap((candidate) => {
      const id = typeof candidate?.model === 'string' ? candidate.model.toLowerCase() : '';
      const match = id.match(sparkModel);
      const modelRepo = typeof candidate?.hf_repo === 'string' ? candidate.hf_repo.toLowerCase() : '';
      const file = typeof candidate?.hf_filename === 'string' ? candidate.hf_filename.toLowerCase() : '';
      if (!match || modelRepo !== 'xhtoken/' + id + '-gguf' || !file.startsWith(id + '-') || !file.endsWith('.gguf') ||
          !Number.isFinite(candidate.min_ram_gb) || candidate.min_ram_gb <= 0) return [];
      return [{
        id,
        model: 'Spark-X2.' + match[1] + '-' + match[2].toUpperCase(),
        tier,
        modelRepo,
        file,
        ram: candidate.min_ram_gb,
        appVersion: candidate.min_app_version ?? '',
      }];
    });
  });
  const first = candidates[0];
  if (!first) return null;
  const line = source.split('\n').findIndex((value) => value.toLowerCase().includes('"' + first.id + '"')) + 1;
  return {
    model: first.model,
    models: [...new Set(candidates.map(({ model }) => model))],
    mode: 'device_rules',
    line: Math.max(line, 1),
    signature: candidates.map(({ tier, modelRepo, file, ram, appVersion }) =>
      JSON.stringify([tier, modelRepo, file, ram, appVersion])).join('\n'),
  };
}
