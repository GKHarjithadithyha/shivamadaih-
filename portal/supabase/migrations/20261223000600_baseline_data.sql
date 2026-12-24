-- Baseline reference data. Safe to run again.
insert into public.roles (name, description) values
  ('super_admin', 'Full administration including staff and roles'),
  ('content_editor', 'Website content, photographs and publications'),
  ('complaint_officer', 'Complaint handling')
on conflict (name) do nothing;

insert into public.permissions (permission_key, description) values
  ('content.manage', 'Manage portfolio and website content'),
  ('media.manage', 'Manage public photographs'),
  ('publications.manage', 'Manage publications'),
  ('settings.manage', 'Manage site settings'),
  ('complaints.manage', 'Handle complaints'),
  ('departments.manage', 'Manage departments and complaint categories'),
  ('staff.manage', 'Manage staff accounts and roles'),
  ('audit.read', 'Read audit logs'),
  ('stories.approve', 'Approve public success stories')
on conflict (permission_key) do nothing;

insert into public.role_permissions (role_id, permission_id)
select r.id, p.id from public.roles r cross join public.permissions p
where r.name = 'super_admin'
   or (r.name = 'content_editor'
       and p.permission_key in ('content.manage', 'media.manage', 'publications.manage'))
   or (r.name = 'complaint_officer' and p.permission_key = 'complaints.manage')
on conflict do nothing;

-- department_id stays null until the office confirms jurisdiction.
insert into public.complaint_categories (slug, name_en, name_kn) values
  ('roads', 'Roads and Potholes', 'ರಸ್ತೆಗಳು ಮತ್ತು ಗುಂಡಿಗಳು'),
  ('water', 'Drinking Water', 'ಕುಡಿಯುವ ನೀರು'),
  ('drainage_sewage', 'Drainage and Sewage', 'ಚರಂಡಿ ಮತ್ತು ಒಳಚರಂಡಿ'),
  ('garbage', 'Garbage Management', 'ಕಸ ನಿರ್ವಹಣೆ'),
  ('electricity', 'Electricity', 'ವಿದ್ಯುತ್'),
  ('streetlights', 'Streetlights', 'ಬೀದಿ ದೀಪಗಳು'),
  ('public_infrastructure', 'Public Infrastructure', 'ಸಾರ್ವಜನಿಕ ಮೂಲಸೌಕರ್ಯ'),
  ('parks_playgrounds', 'Parks and Playgrounds', 'ಉದ್ಯಾನಗಳು ಮತ್ತು ಆಟದ ಮೈದಾನಗಳು'),
  ('health', 'Public Health', 'ಸಾರ್ವಜನಿಕ ಆರೋಗ್ಯ'),
  ('education', 'Education', 'ಶಿಕ್ಷಣ'),
  ('government_schemes', 'Government Schemes', 'ಸರ್ಕಾರಿ ಯೋಜನೆಗಳು'),
  ('traffic', 'Traffic Problems', 'ಸಂಚಾರ ಸಮಸ್ಯೆಗಳು'),
  ('other', 'Other Issues', 'ಇತರ ಸಮಸ್ಯೆಗಳು')
on conflict (slug) do nothing;

insert into public.site_settings (id, website_name_en) values (1, 'R. Shivamadaiah')
on conflict (id) do nothing;
