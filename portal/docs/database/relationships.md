# Relationships

```mermaid
erDiagram
  auth_users ||--o| profiles : has
  profiles ||--o{ user_roles : holds
  roles ||--o{ user_roles : grants
  roles ||--o{ role_permissions : includes
  permissions ||--o{ role_permissions : in
  profiles ||--o{ posts : authors
  posts ||--o{ post_media : shows
  media ||--o{ post_media : used_in
  post_media |o--o| posts : cover_of
  posts ||--o{ post_tags : tagged
  tags ||--o{ post_tags : labels
  media ||--o{ hero_sections : illustrates
  media ||--o{ about_sections : illustrates
  media ||--o{ publications : covers
  media ||--o{ site_settings : logo
  departments ||--o{ complaint_categories : handles
  departments ||--o{ complaints : receives
  complaint_categories ||--o{ complaints : classifies
  profiles ||--o{ complaints : assigned
  complaints ||--o{ complaint_history : logs
  complaints ||--o{ complaint_assignments : routes
  complaints ||--o{ complaint_media : evidence
  complaints ||--o{ complaint_notes : notes
  complaints ||--o{ complaint_feedback : rated
  complaints ||--o{ complaint_publications : source_of
  posts ||--o| complaint_publications : story
  profiles ||--o{ notifications : receives
  complaints ||--o{ notifications : about
```

`audit_logs.actor_id` intentionally has no foreign key.

## Delete behaviour

| Deleted              | Effect                                                                                  |
| -------------------- | --------------------------------------------------------------------------------------- |
| Post                 | Its `post_media`, `post_tags` and story link are removed. Images and the complaint stay |
| Media                | Refused while referenced                                                                |
| Complaint            | No API role can delete complaints                                                       |
| Department, category | Refused while complaints refer to it                                                    |
| Staff account        | Profile and roles removed; authorship columns become null                               |
