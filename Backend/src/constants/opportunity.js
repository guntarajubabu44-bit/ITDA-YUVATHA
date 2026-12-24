export const OPPORTUNITY_TYPES = Object.freeze([
  'training',
  'coaching',
  'job',
  'exam',
  'apprenticeship',
  'internship',
  'jobfair',
  'skill_course',
]);

export const OPPORTUNITY_CATEGORIES = Object.freeze([
  'Group1-4',
  'UPSC',
  'APPSC',
  'SSC',
  'Banking',
  'AI/ML',
  'Python',
  'Java',
  'MERN',
  'Computer',
  'Electrical',
  'Mechanical',
  'Sports',
  'Dance',
  'Leadership',
  'English',
]);

export const OPPORTUNITY_STATUS = Object.freeze({
  DRAFT: 'draft',
  PUBLISHED: 'published',
  CLOSED: 'closed',
});

export const OPPORTUNITY_STATUS_LIST = Object.freeze(Object.values(OPPORTUNITY_STATUS));

export const EDUCATION_QUALIFICATIONS = Object.freeze([
  'below_10th',
  '10th',
  '12th_inter',
  'iti',
  'diploma',
  'graduate',
  'post_graduate',
  'other',
]);

export const ELIGIBILITY_GENDERS = Object.freeze(['all', 'male', 'female', 'other']);
