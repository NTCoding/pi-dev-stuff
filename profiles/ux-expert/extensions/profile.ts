import { getBuiltinModel } from '@earendil-works/pi-ai/providers/all'
import type { ExtensionAPI, ExtensionFactory } from '@earendil-works/pi-coding-agent'
import { defineProfile } from '../../../platform/domain/profile/profile'
import { builtinProfileModel } from '../../../platform/domain/profile/pi-model-reference'
import { definePiProfile } from '../../../platform/domain/profile/pi-profile-extension'
import { offerTheWaysIntoTheWork } from '../start-of-session/offer-the-ways-in'

export const profile = defineProfile({
  name: 'ux-expert',
  description: 'Designs and repairs product interfaces, with the impeccable playbooks',
  defaults: {
    model: builtinProfileModel(getBuiltinModel('openai-codex', 'gpt-5.6-sol')),
    thinkingLevel: 'high',
    tools: ['read', 'write', 'edit', 'grep', 'find', 'ls', 'bash'],
  },
})

const profileExtension = definePiProfile(import.meta.url, profile)

const extension: ExtensionFactory = (pi: ExtensionAPI): void => {
  void profileExtension(pi)
  offerTheWaysIntoTheWork(pi)
}

export default Object.assign(extension, {
  profile: profileExtension.profile,
  profileRoot: profileExtension.profileRoot,
})
