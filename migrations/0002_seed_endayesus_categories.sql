-- Initial campus identity and category catalog only.
-- This migration intentionally does NOT insert sample buildings or coordinates.
INSERT OR IGNORE INTO campuses (
  id, slug, name, country, country_code, timezone, is_active
) VALUES (
  'campus_endayesus', 'endayesus-campus', 'Endayesus Campus',
  'Ethiopia', 'ET', 'Africa/Addis_Ababa', 1
);

INSERT OR IGNORE INTO campus_categories
  (id, campus_id, category_key, label, description, icon, sort_order, is_active, is_public)
VALUES
  ('category_building', 'campus_endayesus', 'building', 'Buildings', 'Campus buildings and learning spaces.', 'building-2', 10, 1, 1),
  ('category_office', 'campus_endayesus', 'office', 'Offices', 'Administrative and campus offices.', 'briefcase', 20, 1, 1),
  ('category_facility', 'campus_endayesus', 'facility', 'Facilities', 'Shared campus facilities and amenities.', 'grid', 30, 1, 1),
  ('category_department', 'campus_endayesus', 'department', 'Departments', 'Academic and organizational departments.', 'graduation-cap', 40, 1, 1),
  ('category_service', 'campus_endayesus', 'service', 'Services', 'Student and campus services.', 'users', 50, 1, 1);
