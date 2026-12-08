// A stage has something to show once the batch is there or on its way to it.
export const canOpen = (stage) => stage.reached || Boolean(stage.legIn);
