import type { Story } from './types'

const files = import.meta.glob<{ story: Story }>('../stories/*.ts')

export const hasStory = (id: string) => `../stories/${id}.ts` in files

export async function loadStory(id: string): Promise<Story | undefined> {
  return (await files[`../stories/${id}.ts`]?.())?.story
}

export const photoUrl = (id: string, name: string) => `${import.meta.env.BASE_URL}canh/${name === 'the' ? id : `${id}/${name}`}.jpg`
