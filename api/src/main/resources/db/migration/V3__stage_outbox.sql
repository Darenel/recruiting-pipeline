create table stage_outbox(
 id uuid primary key, application_id uuid not null, payload text not null,
 created_at timestamptz not null default now(), published_at timestamptz
);
create index stage_outbox_pending on stage_outbox(created_at) where published_at is null;
create table activity_feed(id uuid primary key, application_id uuid not null, from_stage varchar(30), to_stage varchar(30) not null,event_time timestamptz not null);
create index activity_recent on activity_feed(event_time desc);
create function enqueue_stage_event() returns trigger language plpgsql as $$
begin
 insert into stage_outbox(id,application_id,payload) values(
  new.id,new.application_id,json_build_object('id',new.id,'applicationId',new.application_id,'fromStage',new.from_stage,'toStage',new.to_stage,'createdAt',new.created_at)::text);
 return new;
end;
$$;
create trigger stage_outbox_insert after insert on stage_events for each row execute function enqueue_stage_event();
