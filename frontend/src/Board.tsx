import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type KeyboardCoordinateGetter,
} from '@dnd-kit/core';
import { GripVertical } from 'lucide-react';
import {
  stageNames,
  stages,
  type Board,
  type BoardApplication,
  type BoardColumn,
  type Stage,
  type Vacancy,
} from './domain';
import { useOptions, useResource } from './data';
import { json } from './api';
import { useSession } from './session';
import { Loading, Notice } from './ui';
import './board.css';

type Move = { id: string; toStage: Stage };
type MoveCard = (move: Move) => void;

const nextColumn: KeyboardCoordinateGetter = (
  event,
  { context, currentCoordinates },
) => {
  const step =
    event.code === 'ArrowRight' ? 1 : event.code === 'ArrowLeft' ? -1 : 0;
  if (!step) return;
  event.preventDefault();
  const { over, collisionRect, droppableRects, active } = context;
  const stage = over?.id ?? active?.data.current?.stage;
  const target = stages[stages.indexOf(stage as Stage) + step];
  const rect = target && droppableRects.get(target);
  if (!rect || !collisionRect) return;
  return {
    x:
      currentCoordinates.x +
      rect.left +
      rect.width / 2 -
      collisionRect.left -
      collisionRect.width / 2,
    y:
      currentCoordinates.y +
      rect.top +
      rect.height / 2 -
      collisionRect.top -
      collisionRect.height / 2,
  };
};

function Card({
  item,
  stage,
  busy,
  move,
}: {
  item: BoardApplication;
  stage: Stage;
  busy: boolean;
  move: MoveCard;
}) {
  const drag = useDraggable({ id: item.id, data: { stage }, disabled: busy });
  const [target, setTarget] = useState<Stage>(stage);
  const style = drag.transform
    ? {
        transform:
          'translate(' + drag.transform.x + 'px,' + drag.transform.y + 'px)',
        zIndex: 2,
      }
    : undefined;
  return (
    <article className="board-card" ref={drag.setNodeRef} style={style}>
      <div className="card-title">
        <Link to={'/applications/' + item.id}>{item.candidateName}</Link>
        <button
          type="button"
          ref={drag.setActivatorNodeRef}
          {...drag.attributes}
          {...drag.listeners}
          className="grip"
          disabled={busy}
          aria-label={'Drag ' + item.candidateName}
        >
          <GripVertical size={17} />
        </button>
      </div>
      <p>{item.headline}</p>
      <span className="pill">Score {item.score}</span>
      <small>
        {item.daysInStage}d in stage · {item.interviewCount} interviews
      </small>
      <div className="move">
        <select
          aria-label={'Move ' + item.candidateName + ' to'}
          value={target}
          onChange={(e) => setTarget(e.target.value as Stage)}
          disabled={busy}
        >
          {stages.map((s) => (
            <option key={s} value={s}>
              {stageNames[s]}
            </option>
          ))}
        </select>
        <button
          disabled={busy || target === stage}
          onClick={() => move({ id: item.id, toStage: target })}
        >
          Move
        </button>
      </div>
    </article>
  );
}

function Column({
  column,
  busy,
  move,
}: {
  column: BoardColumn;
  busy: boolean;
  move: MoveCard;
}) {
  const drop = useDroppable({ id: column.stage });
  return (
    <section
      className={'lane' + (drop.isOver ? ' over' : '')}
      aria-label={stageNames[column.stage]}
      ref={drop.setNodeRef}
    >
      <h2>
        {stageNames[column.stage]} <span>{column.applications.length}</span>
      </h2>
      {column.applications.map((item) => (
        <Card
          key={item.id}
          item={item}
          stage={column.stage}
          busy={busy}
          move={move}
        />
      ))}
      {!column.applications.length && <small>No applications</small>}
    </section>
  );
}

export function BoardPage() {
  const { api } = useSession();
  const cache = useQueryClient();
  const [vacancy, setVacancy] = useState('');
  const options = useOptions<Vacancy>('vacancies');
  const path = '/applications/board' + (vacancy ? '?vacancyId=' + vacancy : '');
  const board = useResource<Board>(path);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: nextColumn }),
  );
  const mutation = useMutation({
    mutationFn: ({ id, toStage }: Move) =>
      api('/applications/' + id + '/stage', json('PATCH', { toStage })),
    onMutate: async ({ id, toStage }) => {
      await cache.cancelQueries({ queryKey: [path] });
      const previous = cache.getQueryData<Board>([path]);
      const card = previous?.columns
        .flatMap((c) => c.applications)
        .find((a) => a.id === id);
      if (previous && card)
        cache.setQueryData<Board>([path], {
          columns: previous.columns.map((col) => ({
            ...col,
            applications:
              col.stage === toStage
                ? [...col.applications, { ...card, daysInStage: 0 }]
                : col.applications.filter((a) => a.id !== id),
          })),
        });
      return { previous, path };
    },
    onError: (_error, _move, context) => {
      if (context?.previous)
        cache.setQueryData([context.path], context.previous);
    },
    onSettled: () => cache.invalidateQueries(),
  });
  function move(request: Move) {
    if (!mutation.isPending) mutation.mutate(request);
  }
  return (
    <>
      <div className="heading">
        <h1>Pipeline board</h1>
        <Link className="button primary" to="/applications/new">
          New application
        </Link>
      </div>
      <div className="board-filter field">
        <label htmlFor="board-vacancy">Vacancy</label>
        <select
          id="board-vacancy"
          disabled={mutation.isPending}
          value={vacancy}
          onChange={(e) => setVacancy(e.target.value)}
        >
          <option value="">All vacancies</option>
          {options.data?.map((v) => (
            <option key={v.id} value={v.id}>
              {v.title} · {v.companyName}
            </option>
          ))}
        </select>
      </div>
      <Notice error={mutation.error || board.error || options.error} />
      {board.isPending ? (
        <Loading />
      ) : (
        board.data && (
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={({ active, over }) => {
              if (
                over &&
                active.data.current?.stage !== over.id &&
                stages.includes(over.id as Stage)
              )
                move({ id: String(active.id), toStage: over.id as Stage });
            }}
          >
            <div className="board">
              {board.data.columns.map((column) => (
                <Column
                  key={column.stage}
                  column={column}
                  busy={mutation.isPending}
                  move={move}
                />
              ))}
            </div>
          </DndContext>
        )
      )}
    </>
  );
}
