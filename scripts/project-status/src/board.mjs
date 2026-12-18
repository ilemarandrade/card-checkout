export class BoardError extends Error {
  constructor(message) {
    super(message);
    this.name = 'BoardError';
  }
}

const LOAD = `query($owner: String!, $number: Int!) {
  user(login: $owner) {
    projectV2(number: $number) {
      id
      field(name: "Status") {
        ... on ProjectV2SingleSelectField { id options { id name } }
      }
    }
  }
}`;

const ADD_ITEM = `mutation($project: ID!, $content: ID!) {
  addProjectV2ItemById(input: { projectId: $project, contentId: $content }) { item { id } }
}`;

const SET_STATUS = `mutation($project: ID!, $item: ID!, $field: ID!, $option: String!) {
  updateProjectV2ItemFieldValue(input: {
    projectId: $project, itemId: $item, fieldId: $field, value: { singleSelectOptionId: $option }
  }) { projectV2Item { id } }
}`;

const LIST_ITEMS = `query($project: ID!, $after: String) {
  node(id: $project) {
    ... on ProjectV2 {
      items(first: 100, after: $after) {
        pageInfo { hasNextPage endCursor }
        nodes {
          id
          fieldValueByName(name: "Status") { ... on ProjectV2ItemFieldSingleSelectValue { name } }
          content { ... on Issue { number } }
        }
      }
    }
  }
}`;

/** Projects v2 access through an injected `graphql(query, variables)` function. */
export function createBoard({ graphql, owner = 'ilemarandrade', number = 4 }) {
  let board;

  async function load() {
    if (board) return board;
    const data = await graphql(LOAD, { owner, number });
    const project = data?.user?.projectV2;
    const field = project?.field;
    if (!project || !field)
      throw new BoardError(`Project #${number} or its Status field was not found`);
    board = {
      projectId: project.id,
      fieldId: field.id,
      options: Object.fromEntries(field.options.map((option) => [option.name, option.id])),
    };
    return board;
  }

  /** Every item of the board: the query is paged, so follow the cursor until the last page. */
  async function allItems() {
    const { projectId } = await load();
    const nodes = [];
    let after = null;
    do {
      const data = await graphql(LIST_ITEMS, { project: projectId, after });
      const { nodes: page, pageInfo } = data.node.items;
      nodes.push(...page);
      after = pageInfo?.hasNextPage ? pageInfo.endCursor : null;
    } while (after);
    return nodes;
  }

  return {
    loadBoard: load,

    async ensureItem(issueNodeId) {
      const { projectId } = await load();
      const data = await graphql(ADD_ITEM, { project: projectId, content: issueNodeId });
      return data.addProjectV2ItemById.item.id;
    },

    async setStatus(itemId, name) {
      const { projectId, fieldId, options } = await load();
      const option = options[name];
      if (!option) throw new BoardError(`The Status option "${name}" does not exist on the board`);
      await graphql(SET_STATUS, { project: projectId, item: itemId, field: fieldId, option });
    },

    /** Numbers of every issue on the board, whatever its status. */
    async listIssueNumbers() {
      return (await allItems()).map((node) => node.content?.number).filter(Boolean);
    },

    async listItems(status) {
      return (await allItems())
        .filter((node) => node.content?.number && node.fieldValueByName?.name === status)
        .map((node) => ({ itemId: node.id, issue: node.content.number, status }));
    },
  };
}
