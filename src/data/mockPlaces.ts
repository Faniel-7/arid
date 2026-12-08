import type { CampusPlace } from '../types/place';

/**
 * Temporary UI-only sample data. Names and descriptions are illustrative,
 * not a verified directory of Mekelle University Endayesus Campus.
 * Replace this file with the collected campus dataset when it is available.
 */
export const MOCK_PLACES: CampusPlace[] = [
  {
    id: 'sample-library',
    name: 'Main Library',
    category: 'building',
    subtitle: 'Academic',
    description: 'Sample place information. Verified building details and opening hours will be added after campus data is collected.',
    isMock: true,
  },
  {
    id: 'sample-administration',
    name: 'Administration',
    category: 'office',
    subtitle: 'Campus office',
    description: 'Sample office information. The responsible departments and contact details will be added after verification.',
    isMock: true,
  },
  {
    id: 'sample-lecture-halls',
    name: 'Lecture Halls',
    category: 'building',
    subtitle: 'Learning spaces',
    description: 'Sample learning-space information. Individual room locations will be added when the building directory is ready.',
    isMock: true,
  },
  {
    id: 'sample-student-services',
    name: 'Student Services',
    category: 'facility',
    subtitle: 'Student support',
    description: 'Sample student-support information. The service list and exact locations will be confirmed later.',
    isMock: true,
  },
  {
    id: 'sample-cafeteria',
    name: 'Cafeteria',
    category: 'facility',
    subtitle: 'Food and drink',
    description: 'Sample food-service information. Opening hours and the exact campus location need confirmation.',
    isMock: true,
  },
];
