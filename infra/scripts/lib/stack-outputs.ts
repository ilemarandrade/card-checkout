interface DescribeStacksJson {
  Stacks?: { Outputs?: { OutputKey?: string; OutputValue?: string }[] }[];
}

/** Maps the outputs of `aws cloudformation describe-stacks`; the error names the missing output. */
export function parseStackOutputs(
  describeStacksJson: string,
  required: readonly string[],
): Record<string, string> {
  const parsed = JSON.parse(describeStacksJson) as DescribeStacksJson;
  const outputs: Record<string, string> = {};
  for (const output of parsed.Stacks?.[0]?.Outputs ?? []) {
    if (output.OutputKey && output.OutputValue !== undefined) {
      outputs[output.OutputKey] = output.OutputValue;
    }
  }
  for (const key of required) {
    if (!outputs[key]) {
      throw new Error(`Missing stack output ${key}`);
    }
  }
  return outputs;
}
