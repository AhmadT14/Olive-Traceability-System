import { batchExists } from "../chain/enums.js";
import { getBatch } from "../chain/reader.js";
import * as batchEventRepository from "../db/repositories/batchEvent.repository.js";
import { internalError } from "../errors.js";
import {
  pageOf,
  parseBatchSearchQuery,
  parsePageQuery,
} from "../validation/parse.js";

const CHAIN_READ_BATCH_SIZE = 25;

async function readStates(rows) {
  const states = [];
  for (let i = 0; i < rows.length; i += CHAIN_READ_BATCH_SIZE) {
    const chunk = rows.slice(i, i + CHAIN_READ_BATCH_SIZE);
    states.push(
      ...(await Promise.all(chunk.map((row) => getBatch(row.batchId)))),
    );
  }
  return states;
}

const toView = (row, state) => ({
  batchId: row.batchId,
  farmer: { address: row.farmer ?? null, name: row.farmName ?? null },
  oliveType: row.details?.olive_type ?? null,
  harvestDate: row.details?.harvest_date ?? null,
  quantity: row.details?.quantity ?? null,
  stage: state.stage,
  status: state.status,
  recordedAt: row.recordedAt,
});

const withChainState = async (rows, keep) => {
  const states = await readStates(rows);
  return rows.flatMap((row, index) =>
    batchExists(states[index]) && keep(states[index])
      ? [toView(row, states[index])]
      : [],
  );
};

export async function searchBatches(rawQuery) {
  const { stage, ...filters } = parseBatchSearchQuery(rawQuery);
  const page = parsePageQuery(rawQuery);

  try {
    if (!stage) {
      const [rows, total] = await Promise.all([
        batchEventRepository.searchFarmRecords({
          ...filters,
          ...page,
        }),
        batchEventRepository.countFarmRecords(filters),
      ]);
      return { batches: await withChainState(rows, () => true), total };
    }

    const rows = await batchEventRepository.searchFarmRecords(filters);
    const matches = await withChainState(
      rows,
      (state) => state.stage === stage,
    );
    return { batches: pageOf(matches, page), total: matches.length };
  } catch (err) {
    throw internalError("batch search failed", err);
  }
}
