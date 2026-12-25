import type { StorybookConfig } from '@storybook/react-vite'

// `title` is a core preset Storybook reads for the served HTML <title>, but it
// is missing from the public config type. Without it the page is titled
// "@storybook/core - Storybook".
const config: StorybookConfig & { title: string } = {
  title: 'React Truncate: multi-line truncation with inline "See more"',
  stories: ['../src/stories/**/*.stories.@(ts|tsx)'],
  staticDirs: ['./public'],
  addons: ['@storybook/addon-essentials'],
  framework: {
    name: '@storybook/react-vite',
    options: {},
  },
}

export default config
