package dev.darenel.recruiting.dashboard;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.Map;
import java.util.function.Supplier;
import org.junit.jupiter.api.Test;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ValueOperations;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
class SummaryCacheTest{
 @Test void fallbackWhenRedisUnavailable(){
  var redis=mock(StringRedisTemplate.class);
  when(redis.opsForValue()).thenThrow(new IllegalStateException("offline"));
  var summary=new DashboardSummaryResponse(1,2,3,4,5,60,Map.of());
  assertSame(summary,new SummaryCache(redis,new ObjectMapper()).get(()->summary));
 }
 @Test void hitAvoidsDatabase() throws Exception{
  var redis=mock(StringRedisTemplate.class);
  @SuppressWarnings("unchecked") ValueOperations<String,String> values=mock(ValueOperations.class);
  when(redis.opsForValue()).thenReturn(values);
  var summary=new DashboardSummaryResponse(1,2,3,4,5,60,Map.of());
  var json=new ObjectMapper();
  when(values.get("recruiting:dashboard:summary:v1")).thenReturn(json.writeValueAsString(summary));
  assertEquals(summary,new SummaryCache(redis,json).get(()->{throw new AssertionError("Database called");}));
 }
}
