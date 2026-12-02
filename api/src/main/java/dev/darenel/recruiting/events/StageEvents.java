package dev.darenel.recruiting.events;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.*;
import java.util.concurrent.TimeUnit;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
@Service
public class StageEvents {
 public record Event(UUID id,UUID applicationId,String fromStage,String toStage,String createdAt){}
 private final JdbcTemplate db;private final ObjectMapper mapper;private final KafkaTemplate<String,String> kafka;
 public StageEvents(JdbcTemplate db,ObjectMapper mapper,KafkaTemplate<String,String> kafka){this.db=db;this.mapper=mapper;this.kafka=kafka;}
 public List<Event> recent(int limit,int offset){
  return db.query("select * from activity_feed order by event_time desc,id limit ? offset ?",(r,n)->new Event(r.getObject("id",UUID.class),r.getObject("application_id",UUID.class),r.getString("from_stage"),r.getString("to_stage"),r.getObject("event_time",java.time.OffsetDateTime.class).toString()),limit,offset);
 }
 @Scheduled(fixedDelay=1000) @Transactional(rollbackFor=Exception.class)
 public void publish() throws Exception{
  var pending=db.query("select id,application_id,payload from stage_outbox where published_at is null order by created_at,id limit 20 for update skip locked",(r,n)->new Pending(r.getObject("id",UUID.class),r.getString("application_id"),r.getString("payload")));
  for(var p:pending){
   kafka.send("recruiting.stage-changed.v1",p.applicationId(),p.payload()).get(8,TimeUnit.SECONDS);
   db.update("update stage_outbox set published_at=now() where id=?",p.id());
  }
 }
 @KafkaListener(topics="recruiting.stage-changed.v1",groupId="recruiting-activity") @Transactional
 public void consume(String raw) throws Exception{
  Event e=mapper.readValue(raw,Event.class);
  db.update("insert into activity_feed(id,application_id,from_stage,to_stage,event_time) values(?,?,?,?,cast(? as timestamptz)) on conflict(id) do nothing",e.id(),e.applicationId(),e.fromStage(),e.toStage(),e.createdAt());
 }
 private record Pending(UUID id,String applicationId,String payload){}
}
