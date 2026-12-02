package dev.darenel.recruiting.dashboard;
import java.time.Duration;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;
@Component
public class SummaryCache {
 private static final String KEY="recruiting:dashboard:summary:v1";
 private final StringRedisTemplate redis;private final ObjectMapper json;
 public SummaryCache(StringRedisTemplate redis,ObjectMapper json){this.redis=redis;this.json=json;}
 public DashboardSummaryResponse get(java.util.function.Supplier<DashboardSummaryResponse> fetch){
  try{
   String hit=redis.opsForValue().get(KEY);
   if(hit!=null)return json.readValue(hit,DashboardSummaryResponse.class);
  }catch(Exception ignored){/* Redis is optional; database remains authoritative. */}
  var value=fetch.get();
  try{redis.opsForValue().set(KEY,json.writeValueAsString(value),Duration.ofSeconds(30));}
  catch(Exception ignored){/* fail open to database */}
  return value;
 }
}
