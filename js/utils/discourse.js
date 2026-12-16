import { DJANGO_CONTEXT } from './djangoContext';
import { api, METHOD } from './api';
import { base_url } from '../components/routes/constants';

const DEFAULT_PARENT_CATEGORY_NAME = 'Fragalysis targets';
const DEFAULT_CATEGORY_COLOUR = '0088CC';
const DEFAULT_TEXT_COLOUR = 'FFFFFF';

const getDiscourseRequestObject = (params = {}) => {
  const request = {
    category_name: '',
    parent_category_name: DEFAULT_PARENT_CATEGORY_NAME,
    category_colour: DEFAULT_CATEGORY_COLOUR,
    category_text_colour: DEFAULT_TEXT_COLOUR,
    post_title: '',
    post_content: '',
    post_tags: '{}'
  };

  return { ...request, ...params };
};

export const isDiscourseAvailable = () => {
  return DJANGO_CONTEXT && DJANGO_CONTEXT['authenticated'] && DJANGO_CONTEXT['discourse_available'];
};

export const isDiscourseAvailableNotSignedIn = () => {
  return DJANGO_CONTEXT && DJANGO_CONTEXT['discourse_available'];
};

export const isDiscourseUserAvailable = () => {
  return DJANGO_CONTEXT && DJANGO_CONTEXT['user_present_on_discourse'];
};

export const getDiscourseURL = () => {
  return DJANGO_CONTEXT && DJANGO_CONTEXT['discourse_host'];
};

export const generateDiscourseTargetURL = targetName => {
  let jsonData = getDiscourseRequestObject({ category_name: targetName });
  return api({
    url: `${base_url}/api/discourse_post/`,
    method: METHOD.POST,
    data: jsonData
  });
};

export const createProjectPost = (projectName, targetName, msg, tags) => {
  let jsonData = getDiscourseRequestObject({
    category_name: targetName,
    post_title: projectName,
    post_content: msg,
    post_tags: JSON.stringify(tags)
  });
  return api({
    url: `${base_url}/api/discourse_post/`,
    method: METHOD.POST,
    data: jsonData
  });
};

export const createTagPost = (tag, targetName, msg) => {
  let jsonData = getDiscourseRequestObject({
    category_name: targetName,
    post_title: tag.tag,
    post_content: msg
  });
  return api({
    url: `${base_url}/api/discourse_post/`,
    method: METHOD.POST,
    data: jsonData
  });
};

// Recover the link after an interrupted create without posting the message a second time.
export const findTagPostUrl = async (tag, targetName) => {
  const { data } = await api({ url: `${base_url}/api/discourse_post/`, params: { post_title: tag.tag } });
  if (data?.message === 'No Posts Found') return null;
  if (!data?.Posts) throw new Error(data?.message || 'Could not look up the tag discussion.');
  const response = await createTagPost(tag, targetName, '');
  const url = response.data?.['Post url'];
  if (!url) throw new Error(response.data?.message || 'Could not recover the tag discussion link.');
  return url;
};

export const getExistingPost = projectName => {
  let jsonData = getDiscourseRequestObject({
    post_title: projectName
  });
  return api({
    url: `${base_url}/api/discourse_post/`,
    method: METHOD.POST,
    data: jsonData
  });
};

export const openDiscourseLink = url => {
  if (url.includes('http')) {
    window.open(`${url}`, '_blank');
  } else {
    window.open(`${DJANGO_CONTEXT.discourse_host}${url}`, '_blank');
  }
};
