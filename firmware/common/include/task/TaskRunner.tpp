#pragma once
#include "TaskRunner.h"

namespace common
{
    template <typename TaskEnum>
    TaskRunner<TaskEnum>::TaskRunner(TaskEnum idleTask)
        : idleTask(idleTask), activeTask(idleTask), activeTaskId(0)
    {
    }

    template <typename TaskEnum>
    void TaskRunner<TaskEnum>::registerTask(TaskEnum task, Trigger onTrigger, Handler onStart, Handler onProcess, Options options)
    {
        const size_t idx = static_cast<size_t>(task);
        if (idx < handlers.size())
        {
            handlers[idx] = {
                std::move(onTrigger),
                std::move(onStart),
                std::move(onProcess),
                options};
        }
    }

    template <typename TaskEnum>
    void TaskRunner<TaskEnum>::finish()
    {
        activeTask = idleTask;
    }

    template <typename TaskEnum>
    TaskEnum TaskRunner<TaskEnum>::active() const
    {
        return activeTask;
    }

    template <typename TaskEnum>
    uint32_t TaskRunner<TaskEnum>::activeId() const
    {
        return activeTaskId;
    }

    template <typename TaskEnum>
    void TaskRunner<TaskEnum>::tick()
    {
        for (size_t i = 0; i < handlers.size(); ++i)
        {
            if (handlers[i].onTrigger && handlers[i].onTrigger())
            {
                enqueue(static_cast<TaskEnum>(i));
            }
        }

        if (activeTask == idleTask)
        {
            if (!priorityQueue.isEmpty())
            {
                activate(priorityQueue.read());
            }
            else if (!normalQueue.isEmpty())
            {
                activate(normalQueue.read());
            }
        }

        if (activeTask == idleTask)
        {
            return;
        }

        const size_t idx = static_cast<size_t>(activeTask);
        if (idx < handlers.size() && handlers[idx].onProcess)
        {
            handlers[idx].onProcess();
        }
    }

    template <typename TaskEnum>
    bool TaskRunner<TaskEnum>::enqueue(TaskEnum task)
    {
        if (task == idleTask)
        {
            return false;
        }

        const size_t idx = static_cast<size_t>(task);
        if (idx >= handlers.size())
        {
            return false;
        }

        if (handlers[idx].options.unique && (queued[idx] || activeTask == task))
        {
            return false;
        }

        const bool pushed = handlers[idx].options.priority
                                ? priorityQueue.write(task)
                                : normalQueue.write(task);

        if (pushed)
        {
            queued[idx] = true;
        }

        return pushed;
    }

    template <typename TaskEnum>
    void TaskRunner<TaskEnum>::activate(TaskEnum nextTask)
    {
        if (activeTask == nextTask)
        {
            return;
        }

        activeTask = nextTask;
        ++activeTaskId;

        const size_t idx = static_cast<size_t>(nextTask);
        if (idx < handlers.size())
        {
            queued[idx] = false;
            if (handlers[idx].onStart)
            {
                handlers[idx].onStart();
            }
        }
    }
}