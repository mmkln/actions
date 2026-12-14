// Creation writes to a catalog. Placement writes to the canvas. Never repeat
// the first step if the resource exists and only placement needs a retry.
export async function createAndPlaceResource({
  catalogApi, proposal, resource = null, onCreated, place,
}) {
  if (!resource) {
    const result = await catalogApi.create({
      kind: proposal.kind,
      title: proposal.title,
      parent: null,
      ...(proposal.knowledgeKind ? { knowledgeKind: proposal.knowledgeKind } : {}),
    });
    resource = result.resource;
    onCreated(resource);
  }
  return place(resource);
}
