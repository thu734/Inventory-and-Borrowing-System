export function assertOwnedContainer(container, id, name, label, nonce, image) {
  if (!/^[a-f0-9]{64}$/.test(id) || !container || container.Id !== id || container.Name !== `/${name}` || container.Config?.Labels?.[label] !== nonce || container.Config?.Image !== image) {
    throw new Error('Refusing unowned or mismatched resource');
  }
}

export function assertLocalDockerEndpoint(endpoint) {
  if (!/^npipe:\/\/\/\/\.\/pipe\/[a-zA-Z0-9_.-]+$/.test(endpoint) && !/^unix:\/\/\/[a-zA-Z0-9_./-]+$/.test(endpoint)) {
    throw new Error('Refusing non-local Docker endpoint');
  }
}
