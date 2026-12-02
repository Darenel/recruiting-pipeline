import { useSyncExternalStore } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { stageNames, type Stage } from './domain';
import { useSession } from './session';
import { dateTime, Loading, Notice } from './ui';

interface ActivityEvent {
  id: string;
  applicationId: string;
  fromStage: Stage | null;
  toStage: Stage;
  createdAt: string;
}
function subscribe(listener: () => void) {
  document.addEventListener('visibilitychange', listener);
  return () => document.removeEventListener('visibilitychange', listener);
}

export function ActivityPage() {
  const visible = useSyncExternalStore(
    subscribe,
    () => document.visibilityState === 'visible',
  );
  const { api } = useSession();
  const activity = useQuery({
    queryKey: ['activity'],
    enabled: visible,
    queryFn: ({ signal }) =>
      api<ActivityEvent[]>('/activity?limit=50&offset=0', { signal }),
    refetchInterval: visible ? 5000 : false,
  });
  return (
    <>
      <div className="heading">
        <h1>Activity</h1>
        <button
          disabled={!visible || activity.isFetching}
          onClick={() => void activity.refetch()}
        >
          Refresh
        </button>
      </div>
      <p className="muted">
        Stage changes can take a moment to appear. This feed refreshes every
        five seconds while the tab is visible.
      </p>
      <Notice error={activity.error} />
      {activity.isPending ? (
        <Loading />
      ) : (
        activity.data && (
          <section className="panel">
            <h2>Recent stage changes</h2>
            {activity.data.length ? (
              <ol className="feed">
                {activity.data.map((event) => (
                  <li key={event.id}>
                    <div>
                      <strong>
                        {event.fromStage
                          ? stageNames[event.fromStage] + ' → '
                          : ''}
                        {stageNames[event.toStage]}
                      </strong>
                      <small>{dateTime(event.createdAt)}</small>
                    </div>
                    <Link to={'/applications/' + event.applicationId}>
                      View application
                    </Link>
                  </li>
                ))}
              </ol>
            ) : (
              <p>No activity yet. New stage changes will appear here.</p>
            )}
          </section>
        )
      )}
    </>
  );
}
