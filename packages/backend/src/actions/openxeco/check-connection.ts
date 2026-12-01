import type { BaseActionArgs, ActionResult } from '@/types.js'
import type { OxeActionDependencies, OxeConnectionStatus } from '@/actions/openxeco/types.js'

export const oxeCheckConnection = async ({
  dependencies: { oxeSessionManager },
  id,
}: BaseActionArgs<undefined, OxeActionDependencies>): Promise<ActionResult<OxeConnectionStatus>> => {
  if (!id) {
    return {
      success: false,
      code: 'validation',
      message: 'Please provide a user ID.',
    }
  }

  return {
    success: true,
    data: oxeSessionManager.getConnectionStatus(id),
  }
}
