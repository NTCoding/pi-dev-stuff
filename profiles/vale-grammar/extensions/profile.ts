import { getBuiltinModel } from '@earendil-works/pi-ai/providers/all'
import type { ExtensionAPI, ExtensionFactory } from '@earendil-works/pi-coding-agent'
import { defineProfile } from '../../../platform/domain/profile/profile'
import { builtinProfileModel } from '../../../platform/domain/profile/pi-model-reference'
import { definePiProfile } from '../../../platform/domain/profile/pi-profile-extension'
import { installPageCheck } from '../prose/check-page'

export const profile = defineProfile({
  name: 'checked-editorial',
  description:
    'Writes in a calm neutral voice, and repairs each document with Vale as it is written',
  defaults: {
    model: builtinProfileModel(getBuiltinModel('opencode-go', 'deepseek-v4.1-flash')),
    thinkingLevel: 'low',
  },
})

const profileExtension = definePiProfile(import.meta.url, profile)

const extension: ExtensionFactory = (pi: ExtensionAPI): void => {
  void profileExtension(pi)
  installPageCheck(pi, profileExtension.profileRoot)
}

export default Object.assign(extension, {
  profile: profileExtension.profile,
  profileRoot: profileExtension.profileRoot,
})
