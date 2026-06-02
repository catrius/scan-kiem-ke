export function createConcurrencyLimiter(limit: number) {
  let active = 0
  const queue: Array<() => void> = []

  function next() {
    while (active < limit && queue.length > 0) {
      active++
      const run = queue.shift()!
      run()
    }
  }

  return function <T>(fn: () => Promise<T>): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      queue.push(() => {
        fn()
          .then(resolve, reject)
          .finally(() => {
            active--
            next()
          })
      })
      next()
    })
  }
}
