#pragma once
#include <Arduino.h>
#include <GTL.h>
#include <array>
#include <functional>

#ifndef TASK_RUNNER_QUEUE_SIZE
#error "TASK_RUNNER_QUEUE_SIZE must be defined in platformio.ini"
#endif

namespace common
{
    template <typename TaskEnum>
    class TaskRunner
    {
    public:
        using Handler = std::function<void()>;
        using Trigger = std::function<bool()>;

        struct Options
        {
            bool unique = false;
            bool priority = false;
        };

        explicit TaskRunner(TaskEnum idleTask);

        void registerTask(TaskEnum task, Trigger onTrigger, Handler onStart, Handler onProcess = nullptr, Options options = {});
        void finish();
        TaskEnum active() const;
        uint32_t activeId() const;
        void tick();

    private:
        struct TaskHandlers
        {
            Trigger onTrigger;
            Handler onStart;
            Handler onProcess;
            Options options;
        };

        bool enqueue(TaskEnum task);
        void activate(TaskEnum nextTask);

        TaskEnum idleTask;
        TaskEnum activeTask;
        uint32_t activeTaskId;

        gtl::fifo_static<TaskEnum, TASK_RUNNER_QUEUE_SIZE> priorityQueue;
        gtl::fifo_static<TaskEnum, TASK_RUNNER_QUEUE_SIZE> normalQueue;
        std::array<TaskHandlers, static_cast<size_t>(TaskEnum::Count)> handlers{};
        std::array<bool, static_cast<size_t>(TaskEnum::Count)> queued{};
    };
}

#include "TaskRunner.tpp"