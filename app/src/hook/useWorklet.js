import { useState, useEffect, useRef } from 'react'
import { NativeModules } from 'react-native'
import { Worklet } from 'react-native-bare-kit'
import RPC from 'bare-rpc'

const DEFAULT_CALLBACK = () => { /* No reply */ }

/**
 * Custom hook to manage Worklet and RPC instances
 * @param {Object} options - Configuration options
 * @param {Function} [options.handler=DEFAULT_CALLBACK] - handler function for RPC communications
 * @param {string} [options.bundle_name='/app.bundle'] - Name of the worklet bundle
 * @returns {[Worklet | null, RPC | null]} Tuple containing worklet and RPC instances
 * @throws {Error} When worklet initialization fails
 * @example
 * const [worklet, rpc] = useWorklet({
 *   handler: (message) => console.log(message),
 * })
 */
const useWorklet = ({
  rpcHandler = DEFAULT_CALLBACK,
  bundle_name = '/app.bundle',
}) => {
  const [worklet, setWorklet] = useState(null)
  const [rpc, setRPC] = useState(null)
  const workletRef = useRef(null)

  useEffect(() => {
    let mounted = true

    async function init() {
      if (worklet || rpc) return

      if (!NativeModules?.BareKit?.start) {
        console.warn(
          'BareKit native module is unavailable. Run a native dev/client build instead of Expo Go to enable the chat backend.'
        )
        return
      }

      try {
        const nextWorklet = new Worklet()
        await nextWorklet.start(bundle_name, require('../../worklet/app.bundle'))

        if (!mounted) {
          await nextWorklet.terminate()
          return
        }

        workletRef.current = nextWorklet
        const nextRPC = new RPC(nextWorklet.IPC, rpcHandler)
        setWorklet(nextWorklet)
        setRPC(nextRPC)
      } catch (error) {
        console.error('Error initializing Worklet:', error)
      }
    }

    init()

    return () => {
      mounted = false
    }
  }, [bundle_name, rpc, rpcHandler, worklet])

  useEffect(() => () => {
    if (!workletRef.current) return

    workletRef.current.terminate().catch((error) => {
      console.error('Error terminating Worklet:', error)
    })
  }, [])

  return [worklet, rpc]
}

export default useWorklet
