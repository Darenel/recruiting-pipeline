package dev.darenel.recruiting.events;
import java.util.List;
import org.springframework.web.bind.annotation.*;
@RestController
@RequestMapping("/api/v1/activity")
class ActivityController{
 private final StageEvents service;ActivityController(StageEvents service){this.service=service;}
 @GetMapping List<StageEvents.Event> recent(@RequestParam(defaultValue="50") int limit,@RequestParam(defaultValue="0") int offset){return service.recent(Math.clamp(limit,1,100),Math.max(offset,0));}
}
